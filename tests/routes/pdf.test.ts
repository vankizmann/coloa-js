import { test, expect, beforeAll, afterAll } from "bun:test";
import { readFile } from "node:fs/promises";
import { makeApp } from "../support/app.ts";
import { timedTest } from "../support/timing.ts";
import { startRemote } from "../support/remote.ts";
import { send } from "../support/send.ts";
import { info, pixel } from "../support/measure.ts";
import { fixture } from "../support/generate.ts";
import { renderPdf } from "#src/services/decode.ts";

// Spec: docs/development/tests/pdf.md. three-pages.pdf is red, green and blue, one colour per page.
let [app, remote] = [
    null as any, null as any
];

beforeAll(async () => {
    remote = await startRemote();
    app = await makeApp();
}, 60000);

afterAll(async () => {
    await Promise.all([app.shutdown(), remote.close()]);
});

test('PDF-01 first page only', async () => {

    let response = await send(app, '/size', { size: '600,auto' }, { file: fixture('three-pages.pdf') });
    let [r, g, b] = await pixel(response.rawPayload, 300, 400);

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('image/webp');
    expect(r).toBeGreaterThan(200);
    expect(g + b).toBeLessThan(60);
});

test('PDF-02 rendered at 300 DPI', async () => {

    let response = await send(app, '/webp', {}, { file: fixture('three-pages.pdf') });
    let result = await info(response.rawPayload);

    expect([result.width, result.height]).toEqual([2480, 3509]);
}, 30000);

test('PDF-03 page size kept', async () => {

    let response = await send(app, '/size', { size: '600,auto' }, { file: fixture('a4-landscape.pdf') });
    let result = await info(response.rawPayload);

    expect([result.width, result.height]).toEqual([600, 424]);
});

test('PDF-04 every route', async () => {

    let routes : any[] = [
        ['/size', { size: '600,auto' }],
        ['/crop', { size: '600,600' }],
        ['/webp', {}],
        ['/get', { size: '600,600' }],
    ];

    for ( let [route, query] of routes ) {
        expect((await send(app, route, query, { file: fixture('three-pages.pdf') })).statusCode).toBe(200);
    }
}, 30000);

test('PDF-05 white background', async () => {

    let response = await send(app, '/size', { size: '600,auto' }, { file: fixture('transparent.pdf') });

    expect((await info(response.rawPayload)).hasAlpha).toBe(false);
    expect(await pixel(response.rawPayload, 590, 10)).toEqual([255, 255, 255, 255]);
});

test('PDF-06 upload and URL give the same output', async () => {

    let upload = await send(app, '/size', { size: '600,auto' }, { file: fixture('three-pages.pdf') });
    let linked = await send(app, '/size', { size: '600,auto' }, { url: remote.url('/files/three-pages.pdf') });

    expect(linked.rawPayload).toEqual(upload.rawPayload);
});

test('PDF-10 password protected', async () => {

    let response = await send(app, '/size', { size: '600,auto' }, { file: fixture('encrypted.pdf') });

    expect(response.statusCode).toBe(422);
    expect(response.json().detail).toContain('password');
});

test('PDF-11 no pages', async () => {
    expect((await send(app, '/size', { size: '600,auto' }, { file: fixture('empty.pdf') })).statusCode).toBe(422);
});

test('PDF-12 broken file', async () => {
    expect((await send(app, '/size', { size: '600,auto' }, { file: fixture('truncated.pdf') })).statusCode).toBe(422);
});

test('PDF-13 a page too large is rendered at a lower DPI', async () => {

    let raw = renderPdf(await readFile(fixture('poster.pdf')), app.config);

    expect(raw.width * raw.height).toBeLessThanOrEqual(app.config.maxPixels);
    expect(raw.width / raw.height).toBeCloseTo(2384 / 3370, 2);

    let response = await send(app, '/size', { size: '600,auto' }, { file: fixture('poster.pdf') });

    expect(response.statusCode).toBe(200);
}, 60000);

timedTest('PDF-30 render time', async () => {

    let buffer = await readFile(fixture('three-pages.pdf'));

    renderPdf(buffer, app.config);

    let started = performance.now();
    renderPdf(buffer, app.config);
    let elapsed = performance.now() - started;

    console.log(`PDF-30 render: ${Math.round(elapsed)} ms`);
    expect(elapsed).toBeLessThanOrEqual(300);
});