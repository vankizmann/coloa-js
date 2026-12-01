import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { makeApp } from "../support/app.ts";
import { startRemote } from "../support/remote.ts";
import { send } from "../support/send.ts";
import { info, pixel } from "../support/measure.ts";
import { fixture } from "../support/generate.ts";

// Spec: docs/development/tests/source.md. Every case runs against all four image routes.
const Routes : any[] = [
    ['/size', { size: '600,auto' }],
    ['/crop', { size: '600,600' }],
    ['/webp', {}],
    ['/get', { size: '600,600' }],
];

let [app, strict, slow, remote] = [
    null as any, null as any, null as any, null as any
];

beforeAll(async () => {
    remote = await startRemote();
    app = await makeApp();
    strict = await makeApp({ allowHosts: [] });
    slow = await makeApp({ fetchTimeoutMs: 300 });
}, 60000);

afterAll(async () => {
    await Promise.all([app.shutdown(), strict.shutdown(), slow.shutdown(), remote.close()]);
});

// /get answers JSON with URLs, the other routes the image itself.
const output = async (route : string, response : any) => {

    if ( route !== '/get' ) {
        return response.rawPayload;
    }

    let url = Object.values(response.json().urls)[0] as string;
    let file = await app.inject({ method: 'GET', url: new URL(url).pathname });

    return file.rawPayload;
};

const ok = (route : string, response : any) => {

    expect(response.statusCode).toBe(200);

    if ( route === '/get' ) {
        expect(response.headers['content-type']).toContain('application/json');
    } else {
        expect(response.headers['content-type']).toBe('image/webp');
    }
};

for ( let [route, query] of Routes ) {

    describe(route, () => {

        test('SRC-01 upload as multipart', async () => {
            ok(route, await send(app, route, query, { file: fixture('small.jpg') }));
        });

        test('SRC-02 image from a URL gives the same output as the upload', async () => {

            let upload = await send(app, route, query, { file: fixture('small.jpg') });
            let linked = await send(app, route, query, { url: remote.url('/files/small.jpg') });

            ok(route, linked);
            expect(await output(route, linked)).toEqual(await output(route, upload));
        });

        test('SRC-03 type read from content, not name', async () => {
            ok(route, await send(app, route, query, { file: fixture('jpeg-as.png'), name: 'photo.png' }));
        });

        test('SRC-04 EXIF orientation applied', async () => {

            let response = await send(app, route, route === '/webp' ? {} : { size: '600,auto' }, { file: fixture('exif-orientation.jpg') });
            let result = await info(await output(route, response));

            expect(result.height).toBeGreaterThan(result.width);
        });

        test('SRC-05 metadata removed', async () => {

            let response = await send(app, route, query, { file: fixture('exif-gps.jpg') });

            expect((await info(await output(route, response))).exif).toBe(false);
        });

        test('SRC-10 neither upload nor URL', async () => {

            let response = await send(app, route, query);

            expect(response.statusCode).toBe(400);
            expect(response.json().detail).toBeString();
        });

        test('SRC-11 upload over 20 MB', async () => {
            expect((await send(app, route, query, { file: fixture('oversize.jpg') })).statusCode).toBe(413);
        });

        test('SRC-12 URL answers over 20 MB', async () => {
            expect((await send(app, route, query, { url: remote.url('/oversize') })).statusCode).toBe(413);
            expect((await send(app, route, query, { url: remote.url('/oversize-declared') })).statusCode).toBe(413);
        });

        test('SRC-13 more than 80 MP is refused before decoding', async () => {
            expect((await send(app, route, query, { file: fixture('bomb.png') })).statusCode).toBe(422);
        });

        test('SRC-14 unsupported type', async () => {

            for ( let name of ['text.txt', 'image.svg', 'image.heic', 'video.mp4'] ) {

                let response = await send(app, route, query, { file: fixture(name) });

                expect(response.statusCode).toBe(415);
                expect(response.json().detail).toContain('Mime');
            }
        });

        test('SRC-15 broken file', async () => {
            expect((await send(app, route, query, { file: fixture('truncated.jpg') })).statusCode).toBe(422);
            expect((await send(app, route, query, { file: fixture('truncated.pdf') })).statusCode).toBe(422);
        });

        test('SRC-16 URL not reachable', async () => {
            expect((await send(app, route, query, { url: 'http://unknown-host.invalid/photo.jpg' })).statusCode).toBe(502);
        });

        test('SRC-17 URL answers with an error', async () => {

            let response = await send(app, route, query, { url: remote.url('/status/404') });

            expect(response.statusCode).toBe(502);
            expect(response.json().detail).toContain('404');
        });

        test('SRC-18 URL too slow', async () => {
            expect((await send(slow, route, query, { url: remote.url('/slow') })).statusCode).toBe(504);
        });

        test('SRC-19 URL to a private address', async () => {

            let urls = [
                `http://127.0.0.1:${remote.port}/files/small.jpg`,
                'http://10.0.0.5/photo.jpg',
            ];

            for ( let url of urls ) {
                expect((await send(strict, route, query, { url })).statusCode).toBe(400);
            }

            // localhost is allowed in the test app; the redirect target is not.
            let redirect = remote.url('/redirect?to=' + encodeURIComponent(urls[0]));

            expect((await send(app, route, query, { url: redirect })).statusCode).toBe(400);
        });

        test('SRC-40 JPEG', async () => {
            ok(route, await send(app, route, query, { file: fixture('small.jpg') }));
        });

        test('SRC-41 PNG with transparency', async () => {

            let response = await send(app, route, route === '/webp' ? {} : { size: '600,auto' }, { file: fixture('alpha.png') });
            let result = await output(route, response);

            ok(route, response);
            expect((await info(result)).hasAlpha).toBe(true);
            expect((await pixel(result, 10, 10))[3]).toBe(0);
        });

        test('SRC-42 GIF', async () => {
            ok(route, await send(app, route, query, { file: fixture('still.gif') }));
        });

        test('SRC-43 animated GIF becomes a still of the first frame', async () => {

            let response = await send(app, route, query, { file: fixture('animated.gif') });

            ok(route, response);
            expect((await info(await output(route, response))).pages).toBe(1);
        });

        test('SRC-44 TIFF', async () => {
            ok(route, await send(app, route, query, { file: fixture('photo.tiff') }));
        });

        test('SRC-45 multi-page TIFF uses the first page', async () => {

            let response = await send(app, route, query, { file: fixture('multipage.tiff') });
            let [r, g, b] = await pixel(await output(route, response), 5, 5);

            ok(route, response);
            expect(r).toBeGreaterThan(200);
            expect(g + b).toBeLessThan(60);
        });

        test('SRC-46 AVIF', async () => {
            ok(route, await send(app, route, query, { file: fixture('photo.avif') }));
        });

        test('SRC-47 WebP', async () => {
            ok(route, await send(app, route, query, { file: fixture('photo.webp') }));
        });

        test('SRC-48 animated WebP becomes a still, except on /webp', async () => {

            let response = await send(app, route, query, { file: fixture('animated.webp') });

            ok(route, response);
            expect((await info(await output(route, response))).pages).toBe(route === '/webp' ? 10 : 1);
        });

        test('SRC-49 PDF', async () => {
            ok(route, await send(app, route, query, { file: fixture('three-pages.pdf') }));
        });
    });
}