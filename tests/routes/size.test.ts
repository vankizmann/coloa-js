import { test, expect, beforeAll, afterAll } from "bun:test";
import { readFile, readdir } from "node:fs/promises";
import { makeApp } from "../support/app.ts";
import { send } from "../support/send.ts";
import { info, pixel, ssim, detailEnergy } from "../support/measure.ts";
import { fixture } from "../support/generate.ts";
import { setPhotos, reference, encodeOnce, median, MinSetPhotos, MinSsim, SetSsim, SetDetail } from "../support/quality.ts";

// Spec: docs/development/tests/size.md
let app : any = null;

beforeAll(async () => {
    app = await makeApp();
}, 60000);

afterAll(async () => {
    await app.shutdown();
});

const size = async (query : any, file : string) => {

    let response = await send(app, '/size', query, { file: fixture(file) });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('image/webp');

    return {
        response, result: await info(response.rawPayload)
    };
};

test('SIZE-01 width only', async () => {

    let { result } = await size({ size: '600,auto' }, 'landscape.jpg');

    expect([result.width, result.height]).toEqual([600, 450]);
});

test('SIZE-02 height only', async () => {

    let { result } = await size({ size: 'auto,600' }, 'landscape.jpg');

    expect([result.width, result.height]).toEqual([800, 600]);
});

test('SIZE-03 a single number is the width', async () => {

    let { result } = await size({ size: '600' }, 'portrait.jpg');

    expect([result.width, result.height]).toEqual([600, 800]);
});

test('SIZE-04 both sides fit inside without cropping', async () => {

    let { result } = await size({ size: '600,600' }, 'landscape.jpg');

    expect([result.width, result.height]).toEqual([600, 450]);
});

test('SIZE-05 colon as separator', async () => {

    let [comma, colon] = [
        await size({ size: '600,auto' }, 'landscape.jpg'), await size({ size: '600:auto' }, 'landscape.jpg')
    ];

    expect(colon.response.rawPayload).toEqual(comma.response.rawPayload);
});

test('SIZE-06 no size keeps the size and only compresses', async () => {

    let { response, result } = await size({}, 'landscape.jpg');

    expect([result.width, result.height]).toEqual([4000, 3000]);
    expect(response.rawPayload.length).toBeLessThan((await readFile(fixture('landscape.jpg'))).length);
});

test('SIZE-07 never scales up', async () => {

    let { result } = await size({ size: '1920,auto' }, 'small.jpg');

    expect([result.width, result.height]).toEqual([800, 600]);
});

test('SIZE-08 transparency kept', async () => {

    let { response, result } = await size({ size: '600,auto' }, 'alpha.png');

    expect(result.hasAlpha).toBe(true);
    expect((await pixel(response.rawPayload, 10, 10))[3]).toBe(0);
    expect((await pixel(response.rawPayload, 500, 200))[3]).toBe(255);
});

test('SIZE-09 every request is processed anew and nothing is stored', async () => {

    let first = await size({ size: '600,auto' }, 'small.jpg');
    let second = await size({ size: '600,auto' }, 'small.jpg');

    expect(second.response.rawPayload).toEqual(first.response.rawPayload);

    // The same name with other content: the answer follows the content.
    let changed = await send(app, '/size', { size: '600,auto' }, { file: fixture('still.gif'), name: 'small.jpg' });

    expect(changed.rawPayload).not.toEqual(first.response.rawPayload);
    expect(await readdir(app.config.storage)).toEqual([]);
});

test('SIZE-10 not a number', async () => {

    let response = await send(app, '/size', { size: 'abc,auto' }, { file: fixture('small.jpg') });

    expect(response.statusCode).toBe(400);
    expect(response.json().detail).toContain('abc');
});

test('SIZE-11 zero or negative', async () => {

    for ( let value of ['0,auto', '-5,auto'] ) {
        expect((await send(app, '/size', { size: value }, { file: fixture('small.jpg') })).statusCode).toBe(400);
    }
});

test('SIZE-12 above the output limit', async () => {
    expect((await send(app, '/size', { size: '10000,auto' }, { file: fixture('small.jpg') })).statusCode).toBe(400);
});

test('SIZE-13 too many values', async () => {
    expect((await send(app, '/size', { size: '600,400,200' }, { file: fixture('small.jpg') })).statusCode).toBe(400);
});

test('SIZE-20 photos look like the source, the set as good and as crisp as reSmush.it', async () => {

    let extra = [
        fixture('person-left.jpg'), fixture('landscape.jpg')
    ];

    let [photos, scores, details] = [
        await setPhotos(), [] as number[], [] as number[]
    ];

    for ( let photo of [...extra, ...photos] ) {

        let buffer = await readFile(photo);
        let response = await send(app, '/size', { size: '1920,auto' }, { file: buffer });
        let original = await reference(buffer, app.config, { size: [1920, null] });
        let score = await ssim(response.rawPayload, original);

        console.log(`SIZE-20 ${photo.split('/').pop()}: ${Math.round(response.rawPayload.length / 1024)} KB, SSIM ${score.toFixed(4)}`);
        expect(score).toBeGreaterThanOrEqual(MinSsim);

        if ( photos.includes(photo) ) {
            scores.push(score);
            details.push(await detailEnergy(response.rawPayload) / await detailEnergy(original));
        }
    }

    if ( scores.length > 0 ) {

        let detail = details.reduce((sum, value) => sum + value) / details.length;

        console.log(`SIZE-20 set: SSIM ${(scores.reduce((sum, score) => sum + score) / scores.length).toFixed(4)}, detail ${Math.round(detail * 100)} %`);
        expect(scores.reduce((sum, score) => sum + score) / scores.length).toBeGreaterThanOrEqual(SetSsim);
        expect(detail).toBeGreaterThanOrEqual(SetDetail[0]);
        expect(detail).toBeLessThanOrEqual(SetDetail[1]);
    }
}, 60000);

test('SIZE-21 size target on average', async () => {

    let photos = await setPhotos();

    if ( photos.length < MinSetPhotos ) {
        console.log(`SIZE-21 skipped: needs at least ${MinSetPhotos} photos in tests/fixtures/set, found ${photos.length}`);
        return;
    }

    let sizes : number[] = [];

    for ( let photo of photos ) {
        let response = await send(app, '/size', { size: '1920,auto' }, { file: photo });
        sizes.push(response.rawPayload.length / 1024);
    }

    console.log(`SIZE-21 median ${Math.round(median(sizes))} KB over ${sizes.length} photos`);
    expect(median(sizes)).toBeGreaterThanOrEqual(100);
    expect(median(sizes)).toBeLessThanOrEqual(500);
}, 60000);

test('SIZE-22 detail decides the size', async () => {

    let detailed = await size({ size: '1280,auto' }, 'landscape.jpg');
    let simple = await size({ size: '1280,auto' }, 'gradient.png');

    expect(detailed.response.rawPayload.length).toBeGreaterThan(simple.response.rawPayload.length);
});

test('SIZE-23 same settings for every image, encoded once', async () => {

    let buffer = await readFile(fixture('landscape.jpg'));
    let response = await send(app, '/size', { size: '1920,auto' }, { file: buffer });

    expect(response.rawPayload).toEqual(await encodeOnce(buffer, app.config, [1920, null], app.config.quality));
});

test('SIZE-24 screenshot stays readable', async () => {

    let buffer = await readFile(fixture('screenshot.png'));
    let response = await send(app, '/size', { size: '1920,auto' }, { file: buffer });
    let score = await ssim(response.rawPayload, await reference(buffer, app.config, { size: [1920, null] }));

    console.log(`SIZE-24 screenshot: ${Math.round(response.rawPayload.length / 1024)} KB, SSIM ${score.toFixed(4)}`);
    expect(score).toBeGreaterThanOrEqual(MinSsim);
});