import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { join, basename } from "node:path";
import sharp from "sharp";
import { build } from "#src/app.ts";
import { ssim, detailEnergy } from "../tests/support/measure.ts";

// Runs the photos in tests/fixtures/set through the current coloa-js, the way
// /size?size=1280,auto answers them, and writes the results into
// docs/guide/performance.md, with each source and result for the sliders:
//
//   bun run performance
//
// SSIM and detail are measured against the source scaled to 1280 px with Lanczos
// and kept lossless.
//
// reSmush.it is the yardstick. It only compresses and does not scale, so it gets
// the reference saved as a JPEG at quality 95, like an unoptimised export, and its
// answer is kept as docs/public/compare/<photo>/resmush.jpg. A photo without that
// file is sent to reSmush.it; --resmush sends all of them again:
//
//   bun run performance --resmush

const Root = join(import.meta.dirname, '..');
const SetDir = join(Root, 'tests', 'fixtures', 'set');
const OutDir = join(Root, 'docs', 'public', 'compare');
const Page = join(Root, 'docs', 'guide', 'performance.md');

const ResmushUrl = 'https://api.resmush.it/ws.php?qlty=92';
const RefreshResmush = process.argv.includes('--resmush');

const fetchResmush = async (reference : Buffer, name : string) : Promise<Buffer> => {

    let form = new FormData();
    let exported = await sharp(reference).jpeg({ quality: 95 }).toBuffer();

    form.append('files', new Blob([exported]), name + '.jpg');

    let response = await fetch(ResmushUrl, { method: 'POST', body: form });
    let result = await response.json();

    if ( ! result.dest ) {
        throw new Error('reSmush.it: ' + JSON.stringify(result));
    }

    return Buffer.from(await (await fetch(result.dest)).arrayBuffer());
};

// The output width. 1280 px rather than 1920: from a 2400 px source, compression
// artefacts hide at 1920 px and show at 1280 px, where each pixel carries more.
const Width = 1280;

const kb = (bytes : number) => {
    return Math.round(bytes / 1024);
};

const average = (values : number[]) => {
    return values.reduce((sum, value) => sum + value) / values.length;
};

const median = (values : number[]) => {

    let sorted = [...values].sort((a, b) => a - b);
    let middle = Math.floor(sorted.length / 2);

    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

const run = async () => {

    let app = await build({
        logger: false,
    });

    await app.ready();

    // One request before measuring, so the first photo does not pay for warm-up.
    let send = async (buffer : Buffer, name : string) => {

        let form = new FormData();

        form.append('file', new Blob([buffer]), name);

        let started = performance.now();
        let response = await app.inject({ method: 'POST', url: `/size?size=${Width},auto`, body: form });

        return {
            buffer: response.rawPayload, ms: performance.now() - started
        };
    };

    let files = (await readdir(SetDir)).filter((file) => file.endsWith('.jpg')).sort();

    await send(await readFile(join(SetDir, files[0])), files[0]);

    let rows : any[] = [];

    for ( let file of files ) {

        let name = basename(file, '.jpg');
        let source = await readFile(join(SetDir, file));
        let reference = await sharp(source).resize(Width, null, { kernel: 'lanczos3' }).png().toBuffer();
        let result = await send(source, file);
        let info = await sharp(result.buffer).metadata();
        let original = await sharp(source).metadata();

        let folder = join(OutDir, name);

        await mkdir(folder, { recursive: true });
        await writeFile(join(folder, 'source.jpg'), source);
        await writeFile(join(folder, 'coloa.webp'), result.buffer);

        let resmush = RefreshResmush ? null : await readFile(join(folder, 'resmush.jpg')).catch(() => null);

        if ( ! resmush ) {
            resmush = await fetchResmush(reference, name);
            await writeFile(join(folder, 'resmush.jpg'), resmush);
        }

        rows.push({
            name,
            source: source.length,
            bytes: result.buffer.length,
            ms: result.ms,
            size: `${info.width}×${info.height}`,
            sourceSize: `${original.width}×${original.height}`,
            ssim: await ssim(result.buffer, reference),
            detail: await detailEnergy(result.buffer) / await detailEnergy(reference),
            resmush: resmush && {
                bytes: resmush.length,
                ssim: await ssim(resmush, reference),
                detail: await detailEnergy(resmush) / await detailEnergy(reference),
            },
        });

        console.log(`${name}: ${kb(result.buffer.length)} KB, SSIM ${rows.at(-1).ssim.toFixed(4)}`);
    }

    await app.close();
    await writePage(rows, app.config.quality);
};

const writePage = async (rows : any[], quality : number) => {

    let pick = (key : string, field : string) => {
        return rows.filter((row) => key === 'coloa' || row.resmush).map((row) => key === 'coloa' ? row[field] : row.resmush[field]);
    };

    let line = (label : string, key : string) => {

        let [bytes, scores, details] = [
            pick(key, 'bytes'), pick(key, 'ssim'), pick(key, 'detail')
        ];

        return `| ${label} | ${kb(median(bytes))} KB | ${kb(average(bytes))} KB | ${average(scores).toFixed(4)} | ${Math.min(...scores).toFixed(4)} | ${Math.round(average(details) * 100)} % |`;
    };

    let summary = [
        '| | Median size | Average size | Average SSIM | Lowest SSIM | Detail |',
        '|---|---|---|---|---|---|',
        line(`coloa-js, quality ${quality}`, 'coloa'),
    ];

    if ( rows.some((row) => row.resmush) ) {
        summary.push(line('reSmush.it', 'resmush'));
    }

    let photos = [
        '| Photo | Source | coloa-js | SSIM | Detail | Time | reSmush.it | SSIM | Detail |',
        '|---|---|---|---|---|---|---|---|---|',
    ];

    let sliders : string[] = [];

    for ( let row of rows ) {

        let resmush = row.resmush
            ? `[${kb(row.resmush.bytes)} KB](/compare/${row.name}/resmush.jpg) | ${row.resmush.ssim.toFixed(4)} | ${Math.round(row.resmush.detail * 100)} %`
            : '– | – | –';

        photos.push(`| ${row.name} | [${kb(row.source)} KB](/compare/${row.name}/source.jpg) | [${kb(row.bytes)} KB](/compare/${row.name}/coloa.webp) | ${row.ssim.toFixed(4)} | ${Math.round(row.detail * 100)} % | ${Math.round(row.ms)} ms | ${resmush} |`);
        sliders.push(`### ${row.name}`, '', `<CompareSlider name="${row.name}" />`, '');
    }

    let generated = [
        '<!-- results:start -->',
        `Measured on ${new Date().toISOString().slice(0, 10)} at quality ${quality}, in one process on the development laptop. coloa-js answers with ${rows[0].size}; the median time per photo was ${Math.round(median(rows.map((row) => row.ms)))} ms.`,
        '',
        ...summary,
        '',
        ...photos,
        '',
        '## Sliders',
        '',
        'Each slider lays two versions of a photo on top of each other: pick a version for',
        'each side, drag across the image to move the line, and zoom to 200 % or 400 % to',
        'see the pixels.',
        '',
        `- **coloa-js** and **reSmush.it** are the files they answered with, ${rows[0].size}, unchanged.`,
        `- **Source** is the original at its full ${rows[0].sourceSize}. To lie over the results it is`,
        '  scaled to their width by the browser, so zoomed in it looks sharper than they do:',
        '  it has more pixels to draw from. That difference is what scaling down costs, not',
        '  compression.',
        `- **Zoom** counts in pixels of the results: 100 % shows them at ${Width} px wide.`,
        '',
        ...sliders,
        '<!-- results:end -->',
    ].join('\n');

    let page = await readFile(Page, 'utf8');

    await writeFile(Page, page.replace(/<!-- results:start -->[\s\S]*<!-- results:end -->/, generated));
};

await run();