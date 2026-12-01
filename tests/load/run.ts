import { spawn, execFileSync } from "node:child_process";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import autocannon from "autocannon";
import sharp from "sharp";

// Spec: docs/development/tests/load.md. Runs the real server under Node on a real port and
// sends the test mix with autocannon:
//
//   node tests/load/run.ts [seconds] [connections]
//
// The mix is built from the committed person photo at the sizes the spec names.
// With real photos in tests/fixtures/set the numbers get closer to production.

const [seconds, connections] = [
    Number(process.argv[2] || 30), Number(process.argv[3] || 16)
];

const Port = 8199;
const Root = join(import.meta.dirname, '..', '..');

const Targets = {
    throughput: 10, p97: 1500, single: 400, memory: 1536
};

const multipart = (file : Buffer, name : string) => {

    let boundary = 'coloa' + Math.random().toString(16).slice(2);

    let head = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: application/octet-stream\r\n\r\n`);
    let tail = Buffer.from(`\r\n--${boundary}--\r\n`);

    return {
        body: Buffer.concat([head, file, tail]),
        headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
    };
};

const buildMix = async () => {

    let person = sharp(await readFile(join(Root, 'tests', 'fixtures', 'photos', 'person.jpg')));

    let [web, large, png] = [
        await person.clone().resize(2400, 1600, { fit: 'cover' }).jpeg({ quality: 85 }).toBuffer(),
        await person.clone().resize(5000, 3750, { fit: 'cover' }).jpeg({ quality: 88 }).toBuffer(),
        await person.clone().resize(3000, 2000, { fit: 'cover' }).png().toBuffer(),
    ];

    // 70 % web images, 25 % large JPEGs, 5 % PNGs, all cropped to 1920×1080.
    let entries = [
        ...Array(14).fill(multipart(web, 'web.jpg')),
        ...Array(5).fill(multipart(large, 'large.jpg')),
        multipart(png, 'large.png'),
    ];

    return {
        entries, web,
    };
};

const memoryMb = (pid : number) => {

    try {
        return Number(execFileSync('ps', ['-o', 'rss=', '-p', String(pid)]).toString().trim()) / 1024;
    } catch {
        return 0;
    }
};

const waitReady = async () => {

    for ( let attempt = 0; attempt < 100; attempt++ ) {

        let ready = await fetch(`http://localhost:${Port}/health`).then((response) => response.ok).catch(() => false);

        if ( ready ) {
            return;
        }

        await new Promise((resolve) => setTimeout(resolve, 200));
    }

    throw new Error('Server did not become ready');
};

const run = async () => {

    let storage = await mkdtemp(join(tmpdir(), 'coloa-load-'));
    let mix = await buildMix();

    let server = spawn('node', ['src/server.ts'], {
        cwd: Root,
        env: {
            ...process.env, PORT: String(Port), STORAGE: storage, APP_URL: `http://localhost:${Port}`, WORKERS: process.env.WORKERS || '4'
        },
        stdio: 'ignore',
    });

    await waitReady();

    // LOAD-32: one crop on an idle server, after a warm-up request.
    let single = multipart(mix.web, 'web.jpg');
    let url = `http://localhost:${Port}/crop?size=1920,1080`;

    await fetch(url, { method: 'POST', body: single.body, headers: single.headers });

    let started = performance.now();
    await fetch(url, { method: 'POST', body: single.body, headers: single.headers });
    let singleMs = performance.now() - started;

    let peak = 0;

    let sampler = setInterval(() => {
        peak = Math.max(peak, memoryMb(server.pid as number));
    }, 500);

    let counter = 0;

    let requests = [
        {
            method: 'POST',
            path: '/crop?size=1920,1080',
            setupRequest: (request : any) => {

                let entry = mix.entries[counter++ % mix.entries.length];

                return {
                    ...request, body: entry.body, headers: entry.headers
                };
            },
        },
    ];

    // LOAD-30: as many requests as the server takes, for the throughput.
    let result : any = await autocannon({
        url: `http://localhost:${Port}`, connections, duration: seconds, timeout: 30, requests,
    });

    // LOAD-31: the latency at the target rate, not under overload, where
    // every request also waits for the ones queued before it.
    let paced : any = await autocannon({
        url: `http://localhost:${Port}`, connections, duration: seconds, timeout: 30, requests, overallRate: Targets.throughput,
    });

    clearInterval(sampler);

    let ok = result['2xx'];
    let throughput = ok / result.duration;

    let rows = [
        ['LOAD-30', 'throughput', `${throughput.toFixed(1)} images/s`, `>= ${Targets.throughput}`, throughput >= Targets.throughput],
        ['LOAD-31', 'p97.5 at 10/s', `${paced.latency.p97_5} ms`, `<= ${Targets.p97} ms`, paced.latency.p97_5 <= Targets.p97],
        ['LOAD-32', 'single request', `${Math.round(singleMs)} ms`, `<= ${Targets.single} ms`, singleMs <= Targets.single],
        ['LOAD-37', 'peak memory', `${Math.round(peak)} MB`, `<= ${Targets.memory} MB`, peak <= Targets.memory],
    ];

    console.log(`\n${seconds} s, ${connections} connections, WORKERS=${process.env.WORKERS || 4}, ${ok} ok, ${result.non2xx} not ok, ${result.errors} errors`);
    console.log(`full load: p50 ${result.latency.p50} ms, p97.5 ${result.latency.p97_5} ms`);
    console.log(`at ${Targets.throughput}/s:  p50 ${paced.latency.p50} ms, p97.5 ${paced.latency.p97_5} ms, ${paced.non2xx} not ok\n`);

    for ( let [id, name, value, target, pass] of rows ) {
        console.log(`${pass ? 'pass' : 'FAIL'}  ${id}  ${String(name).padEnd(15)} ${String(value).padEnd(16)} target ${target}`);
    }

    server.kill('SIGTERM');
    await new Promise((resolve) => server.once('exit', resolve));
    await rm(storage, { recursive: true, force: true });

    process.exitCode = rows.every((row) => row[4]) ? 0 : 1;
};

await run();