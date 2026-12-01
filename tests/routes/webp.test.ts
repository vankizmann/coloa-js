import { test, expect, beforeAll, afterAll } from "bun:test";
import { readFile } from "node:fs/promises";
import { makeApp } from "../support/app.ts";
import { send } from "../support/send.ts";
import { info, pixel, ssim } from "../support/measure.ts";
import { fixture } from "../support/generate.ts";
import { reference, encodeOnce, MinSsim } from "../support/quality.ts";

// Spec: docs/development/tests/webp.md
let app : any = null;

beforeAll(async () => {
    app = await makeApp();
}, 60000);

afterAll(async () => {
    await app.shutdown();
});

const webp = async (query : any, file : string) => {

    let response = await send(app, '/webp', query, { file: fixture(file) });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('image/webp');

    return response.rawPayload;
};

test('WEBP-01 default quality at the original size', async () => {

    let output = await webp({}, 'landscape.jpg');
    let result = await info(output);

    expect([result.width, result.height]).toEqual([4000, 3000]);
    expect(output).toEqual(await encodeOnce(await readFile(fixture('landscape.jpg')), app.config, [null, null], app.config.quality));
}, 30000);

test('WEBP-02 given quality', async () => {
    expect(await webp({ quality: 80 }, 'small.jpg')).toEqual(await encodeOnce(await readFile(fixture('small.jpg')), app.config, [null, null], 80));
});

test('WEBP-03 higher quality gives a larger file', async () => {

    let [low, high] = [
        await webp({ quality: 60 }, 'small.jpg'), await webp({ quality: 90 }, 'small.jpg')
    ];

    expect(high.length).toBeGreaterThan(low.length);
});

test('WEBP-04 transparency kept', async () => {

    let output = await webp({}, 'alpha.png');

    expect((await info(output)).hasAlpha).toBe(true);
    expect((await pixel(output, 10, 10))[3]).toBe(0);
});

test('WEBP-05 WebP input is returned as is', async () => {

    let source = await readFile(fixture('photo.webp'));

    expect(await webp({}, 'photo.webp')).toEqual(source);
    expect(await webp({ quality: 30 }, 'photo.webp')).toEqual(source);
});

test('WEBP-06 animated WebP is returned as is', async () => {

    let output = await webp({}, 'animated.webp');

    expect(output).toEqual(await readFile(fixture('animated.webp')));
    expect((await info(output)).pages).toBe(10);
});

test('WEBP-10 quality not a number', async () => {
    expect((await send(app, '/webp', { quality: 'abc' }, { file: fixture('small.jpg') })).statusCode).toBe(400);
});

test('WEBP-11 quality out of range', async () => {

    for ( let quality of [0, 101] ) {
        expect((await send(app, '/webp', { quality }, { file: fixture('small.jpg') })).statusCode).toBe(400);
    }
});

test('WEBP-20 default quality looks like the source', async () => {

    let buffer = await readFile(fixture('person-left.jpg'));
    let output = await webp({}, 'person-left.jpg');
    let score = await ssim(output, await reference(buffer, app.config, { size: [null, null] }));

    console.log(`WEBP-20 person: ${Math.round(output.length / 1024)} KB, SSIM ${score.toFixed(4)}`);
    expect(score).toBeGreaterThanOrEqual(MinSsim);
});

test('WEBP-21 default quality is at most two thirds the size of quality 100', async () => {

    let [standard, full] = [
        await webp({}, 'person-left.jpg'), await webp({ quality: 100 }, 'person-left.jpg')
    ];

    expect(standard.length).toBeLessThanOrEqual(full.length * 2 / 3);
});