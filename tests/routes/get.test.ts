import { test, expect, beforeAll, afterAll } from "bun:test";
import { readdir } from "node:fs/promises";
import { makeApp, AppUrl } from "../support/app.ts";
import { timedTest } from "../support/timing.ts";
import { send } from "../support/send.ts";
import { info } from "../support/measure.ts";
import { fixture } from "../support/generate.ts";

// Spec: docs/development/tests/get.md. person-left.jpg has one person in the left half.
let app : any = null;

beforeAll(async () => {
    app = await makeApp();
}, 60000);

afterAll(async () => {
    await app.shutdown();
});

const get = async (query : any, file : string = 'small.jpg') => {

    let response = await send(app, '/get', query, { file: fixture(file) });

    expect(response.statusCode).toBe(200);

    return response.json();
};

const fetchUrl = (url : string) => {
    return app.inject({ method: 'GET', url: new URL(url).pathname });
};

const withModel = () => {
    expect(app.detector.status).toBe('ready');
};

test('GET-01 several sizes', async () => {

    let result = await get({ size: ['1280,720', '720,1280'] }, 'landscape.jpg');

    expect(Object.keys(result.urls).sort()).toEqual(['1280-720', '720-1280']);
});

test('GET-02 URLs can be fetched', async () => {

    let result = await get({ size: ['1280,720', '720,1280'] }, 'landscape.jpg');

    for ( let [key, url] of Object.entries(result.urls) as any[] ) {

        let response = await fetchUrl(url);
        let output = await info(response.rawPayload);

        expect(response.statusCode).toBe(200);
        expect(response.headers['content-type']).toBe('image/webp');
        expect(`${output.width}-${output.height}`).toBe(key);
    }
});

test('GET-03 URLs use APP_URL', async () => {

    let result = await get({ size: '600,600' });

    for ( let url of Object.values(result.urls) as string[] ) {
        expect(url.startsWith(AppUrl + '/dist/')).toBe(true);
    }
});

test('GET-04 focus given', async () => {

    let result = await get({ size: '600,600', focus: '0.75,0.25' });

    expect(result.focus).toEqual({ x: 0.75, y: 0.25 });
});

test('GET-05 no focus, no detect', async () => {

    let result = await get({ size: '600,600' });

    expect(result.focus).toEqual({ x: 0.5, y: 0.5 });
    expect(result.tags).toBeUndefined();
});

test('GET-06 detection finds the person and focuses on its upper part', async () => {

    withModel();

    let result = await get({ size: '600,600', detect: 1 }, 'person-left.jpg');
    let person = result.tags.find((tag : any) => tag.label === 'person');

    expect(person).toBeDefined();
    expect(person.xpos).toBeLessThan(0.5);
    expect(person.xpos).toBeCloseTo((person.box[0] + person.box[2]) / 2, 3);
    expect(person.ypos).toBeCloseTo((person.box[1] + person.box[3]) / 2, 3);
    expect(result.focus.x).toBeLessThan(0.5);
    expect(result.focus.y).toBeLessThan(person.ypos);
    expect(result.yolo).toBeUndefined();
});

test('GET-07 given focus wins over detection', async () => {

    withModel();

    let result = await get({ size: '600,600', detect: 1, focus: '0.9,0.9' }, 'person-left.jpg');

    expect(result.focus).toEqual({ x: 0.9, y: 0.9 });
    expect(result.tags.length).toBeGreaterThan(0);
});

test('GET-08 nothing detected', async () => {

    withModel();

    let result = await get({ size: '600,600', detect: 1 }, 'gradient.png');

    expect(result.tags).toEqual([]);
    expect(result.focus).toEqual({ x: 0.5, y: 0.5 });
});

test('GET-09 same request twice gives new URLs, old ones still work', async () => {

    let first = await get({ size: '600,600' });
    let second = await get({ size: '600,600' });

    expect(second.urls['600-600']).not.toBe(first.urls['600-600']);
    expect((await fetchUrl(first.urls['600-600'])).statusCode).toBe(200);
});

test('GET-10 no size', async () => {
    expect((await send(app, '/get', {}, { file: fixture('small.jpg') })).statusCode).toBe(400);
});

test('GET-11 too many sizes', async () => {

    let sizes = [...Array(11).keys()].map((index) => `${100 + index},100`);

    expect((await send(app, '/get', { size: sizes }, { file: fixture('small.jpg') })).statusCode).toBe(400);
});

test('GET-12 one invalid size writes nothing', async () => {

    let before = await readdir(app.config.storage);
    let response = await send(app, '/get', { size: ['1280,720', 'abc,720'] }, { file: fixture('small.jpg') });

    expect(response.statusCode).toBe(400);
    expect(await readdir(app.config.storage)).toEqual(before);
});

test('GET-13 model not available falls back to the centre', async () => {

    let blind = await makeApp({ weights: '/nonexistent/yolo.onnx' });
    let response = await send(blind, '/get', { size: '600,600', detect: 1 }, { file: fixture('person-left.jpg') });

    expect(response.statusCode).toBe(200);
    expect(response.json().focus).toEqual({ x: 0.5, y: 0.5 });
    expect(response.json().tags).toEqual([]);

    await blind.shutdown();
});

test('GET-14 result URL expired', async () => {

    let result = await get({ size: '600,600' });

    await app.storage.cleanup(Date.now() + (app.config.resultTtlSeconds + 1) * 1000);

    expect((await fetchUrl(result.urls['600-600'])).statusCode).toBe(404);
});

timedTest('GET-30 detection time', async () => {

    withModel();

    let { default: sharp } = await import("sharp");

    // Decoding the source is not part of detection, so the image is decoded first.
    let { data, info } = await sharp(fixture('landscape.jpg')).resize(1920, 1080).raw().toBuffer({ resolveWithObject: true });
    let image = sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });

    let started = performance.now();
    await app.detector.detect(image, { width: 1920, height: 1080 });
    let elapsed = performance.now() - started;

    console.log(`GET-30 detection: ${Math.round(elapsed)} ms`);
    expect(elapsed).toBeLessThanOrEqual(150);
});

test('GET-31 one detection per request', async () => {

    withModel();

    let [original, calls] = [
        app.detector.detect.bind(app.detector), 0
    ];

    app.detector.detect = async (image : any, size : any) => {
        calls += 1;
        return original(image, size);
    };

    let sizes = [...Array(10).keys()].map((index) => `${200 + index * 10},200`);

    await get({ size: sizes, detect: 1 }, 'person-left.jpg');

    app.detector.detect = original;
    expect(calls).toBe(1);
}, 30000);