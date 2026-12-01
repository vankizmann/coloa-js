import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { FixtureDir } from "./generate.ts";
import { detectType } from "#src/services/source.ts";
import { openImage } from "#src/services/decode.ts";
import { fitImage, cropImage, centre } from "#src/actions/common.ts";
import { encodeWebp } from "#src/services/encode.ts";

// The quality set: real photos in tests/fixtures/set. The size target is checked
// as a median over them, which needs enough photos to mean anything.
export const SetDir = join(FixtureDir, 'set');
export const MinSetPhotos = 5;

// Measured at full resolution on the set: reSmush.it averages an SSIM of 0.988
// (weakest photo 0.982) and holds 125 % of the original's fine detail, which is
// its crisp look. coloa-js sharpens lightly for the same look (about 123 %), which
// moves it a little away from the original: every photo stays above 0.98, the set
// above 0.987, and the detail stays between 110 and 140 % on average.
export const MinSsim = 0.98;
export const SetSsim = 0.987;
export const SetDetail = [
    1.1, 1.4
];

export const setPhotos = async () : Promise<string[]> => {

    let files = await readdir(SetDir).catch(() => []);

    return files.filter((file : string) => /\.(jpe?g|png|webp|avif|tiff?)$/i.test(file)).map((file : string) => {
        return join(SetDir, file);
    });
};

/**
 * The same pipeline as a route, without the encode: what the output would look
 * like with no compression at all, so SSIM measures only what WebP lost.
 *
 * @param {Buffer} buffer
 * @param {any} config
 * @param {any} operation { size, focus } and crop: true for /crop
 * @return {Promise<Buffer>} lossless PNG
 */
export const reference = async (buffer : Buffer, config : any, operation : any) : Promise<Buffer> => {

    let opened = await openImage(buffer, await detectType(buffer), config);

    let image = operation.crop
        ? cropImage(opened, operation.size, centre(operation.focus || [null, null]))
        : fitImage(opened, operation.size);

    return image.png().toBuffer();
};

/**
 * One encode at a given quality, the way the routes do it.
 */
export const encodeOnce = async (buffer : Buffer, config : any, size : any[], quality : number) : Promise<Buffer> => {

    let opened = await openImage(buffer, await detectType(buffer), config);

    return (await encodeWebp(fitImage(opened, size), quality)).buffer;
};

export const median = (values : number[]) => {

    let sorted = [...values].sort((a, b) => a - b);
    let middle = Math.floor(sorted.length / 2);

    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};