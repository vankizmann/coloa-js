import { test, expect, beforeAll, afterAll } from "bun:test";
import { readFile } from "node:fs/promises";
import { makeApp } from "../support/app.ts";
import { send } from "../support/send.ts";
import { info, pixel, ssim, detailEnergy } from "../support/measure.ts";
import { fixture } from "../support/generate.ts";
import { setPhotos, reference, median, MinSetPhotos, MinSsim, SetSsim, SetDetail } from "../support/quality.ts";
import { cropPlan } from "#src/services/geometry.ts";

// Spec: docs/development/tests/crop.md. The grid fixture encodes x in red and y in green, so
// an output pixel tells where in the source it came from.
let app : any = null;

beforeAll(async () => {
    app = await makeApp();
}, 60000);

afterAll(async () => {
    await app.shutdown();
});

const crop = async (query : any, file : string) => {

    let response = await send(app, '/crop', query, { file: fixture(file) });

    expect(response.statusCode).toBe(200);

    return response.rawPayload;
};

// Red and green the grid has at a point of the scaled source.
const expected = (plan : any, x : number, y : number) => {
    return [
        (plan.extract.left + x) / (plan.resize.width - 1) * 255,
        (plan.extract.top + y) / (plan.resize.height - 1) * 255,
    ];
};

const near = (actual : number[], wanted : number[], tolerance : number = 8) => {
    expect(Math.abs(actual[0] - wanted[0])).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(actual[1] - wanted[1])).toBeLessThanOrEqual(tolerance);
};

test('CROP-01 exact size', async () => {

    let result = await info(await crop({ size: '600,600' }, 'landscape.jpg'));

    expect([result.format, result.width, result.height]).toEqual(['webp', 600, 600]);
});

test('CROP-02 centred without focus', async () => {

    let output = await crop({ size: '600,600' }, 'grid.png');

    near(await pixel(output, 300, 300), [127.5, 127.5]);
});

test('CROP-03 focus top right touches the top and right edges', async () => {

    let output = await crop({ size: '600,600', focus: '1,0' }, 'grid.png');
    let corner = await pixel(output, 599, 0);

    expect(corner[0]).toBeGreaterThan(245);
    expect(corner[1]).toBeLessThan(10);
});

test('CROP-04 focus bottom left touches the bottom and left edges', async () => {

    let output = await crop({ size: '600,600', focus: '0,1' }, 'grid.png');
    let corner = await pixel(output, 0, 599);

    expect(corner[0]).toBeLessThan(10);
    expect(corner[1]).toBeGreaterThan(245);
});

test('CROP-05 focus in between', async () => {

    let output = await crop({ size: '600,600', focus: '0.75,0.25' }, 'grid.png');
    let plan = cropPlan({ width: 4000, height: 3000 }, [600, 600], [0.75, 0.25]);

    near(await pixel(output, 300, 300), expected(plan, 300, 300));
});

test('CROP-06 one side auto works like /size', async () => {

    let cropped = await crop({ size: '600,auto' }, 'landscape.jpg');
    let sized = await send(app, '/size', { size: '600,auto' }, { file: fixture('landscape.jpg') });

    expect(cropped).toEqual(sized.rawPayload);
});

test('CROP-07 landscape to portrait', async () => {

    let result = await info(await crop({ size: '720,1280' }, 'landscape.jpg'));

    expect([result.width, result.height]).toEqual([720, 1280]);
});

test('CROP-08 source smaller than target is not scaled up', async () => {

    let result = await info(await crop({ size: '1920,1080' }, 'small.jpg'));

    expect([result.width, result.height]).toEqual([800, 450]);
});

test('CROP-09 focus axis auto is centred', async () => {

    let auto = await crop({ size: '600,600', focus: 'auto,0.2' }, 'grid.png');
    let given = await crop({ size: '600,600', focus: '0.5,0.2' }, 'grid.png');

    expect(auto).toEqual(given);
});

test('CROP-10 missing size returns the original size, as in Python', async () => {

    let result = await info(await crop({}, 'landscape.jpg'));

    expect([result.width, result.height]).toEqual([4000, 3000]);
});

test('CROP-11 focus out of range', async () => {

    for ( let focus of ['1.5,0.5', '-0.1,0.5'] ) {
        expect((await send(app, '/crop', { size: '600,600', focus }, { file: fixture('small.jpg') })).statusCode).toBe(400);
    }
});

test('CROP-12 focus not a number', async () => {
    expect((await send(app, '/crop', { size: '600,600', focus: 'abc,0.5' }, { file: fixture('small.jpg') })).statusCode).toBe(400);
});

test('CROP-13 invalid size', async () => {

    for ( let value of ['0,600', 'abc,600'] ) {
        expect((await send(app, '/crop', { size: value }, { file: fixture('small.jpg') })).statusCode).toBe(400);
    }
});

test('CROP-20 photos look like the source, the set as good and as crisp as reSmush.it', async () => {

    let extra = [
        fixture('person-left.jpg'), fixture('landscape.jpg')
    ];

    let [photos, scores, details] = [
        await setPhotos(), [] as number[], [] as number[]
    ];

    for ( let photo of [...extra, ...photos] ) {

        let buffer = await readFile(photo);
        let response = await send(app, '/crop', { size: '1920,1080' }, { file: buffer });
        let original = await reference(buffer, app.config, { crop: true, size: [1920, 1080] });
        let score = await ssim(response.rawPayload, original);

        console.log(`CROP-20 ${photo.split('/').pop()}: ${Math.round(response.rawPayload.length / 1024)} KB, SSIM ${score.toFixed(4)}`);
        expect(score).toBeGreaterThanOrEqual(MinSsim);

        if ( photos.includes(photo) ) {
            scores.push(score);
            details.push(await detailEnergy(response.rawPayload) / await detailEnergy(original));
        }
    }

    if ( scores.length > 0 ) {

        let detail = details.reduce((sum, value) => sum + value) / details.length;

        console.log(`CROP-20 set: SSIM ${(scores.reduce((sum, score) => sum + score) / scores.length).toFixed(4)}, detail ${Math.round(detail * 100)} %`);
        expect(scores.reduce((sum, score) => sum + score) / scores.length).toBeGreaterThanOrEqual(SetSsim);
        expect(detail).toBeGreaterThanOrEqual(SetDetail[0]);
        expect(detail).toBeLessThanOrEqual(SetDetail[1]);
    }
}, 60000);

test('CROP-21 size target on average', async () => {

    let photos = await setPhotos();

    if ( photos.length < MinSetPhotos ) {
        console.log(`CROP-21 skipped: needs at least ${MinSetPhotos} photos in tests/fixtures/set, found ${photos.length}`);
        return;
    }

    let sizes : number[] = [];

    for ( let photo of photos ) {
        let response = await send(app, '/crop', { size: '1920,1080' }, { file: photo });
        sizes.push(response.rawPayload.length / 1024);
    }

    console.log(`CROP-21 median ${Math.round(median(sizes))} KB over ${sizes.length} photos`);
    expect(median(sizes)).toBeGreaterThanOrEqual(100);
    expect(median(sizes)).toBeLessThanOrEqual(500);
}, 60000);