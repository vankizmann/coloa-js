import sharp from "sharp";

/**
 * @param {Buffer} buffer
 * @return {Promise<any>} format, width, height, hasAlpha, exif, pages
 */
export const info = async (buffer : Buffer) : Promise<any> => {

    let metadata = await sharp(buffer, { pages: -1 }).metadata();

    return {
        format: metadata.format,
        width: metadata.width,
        height: metadata.pageHeight ?? metadata.height,
        hasAlpha: metadata.hasAlpha,
        exif: !! metadata.exif,
        pages: metadata.pages ?? 1,
    };
};

/**
 * @param {Buffer} buffer
 * @param {number} x
 * @param {number} y
 * @return {Promise<number[]>} r, g, b, alpha
 */
export const pixel = async (buffer : Buffer, x : number, y : number) : Promise<number[]> => {

    let { data } = await sharp(buffer).ensureAlpha().extract({
        left: x, top: y, width: 1, height: 1,
    }).raw().toBuffer({
        resolveWithObject: true,
    });

    return [...data];
};

// Decodes fully before anything else: sharp scales WebP and JPEG while decoding
// (shrink-on-load) with another filter than PNG, so scaling inside the comparison
// measured the decoders, not the compression. A lossless WebP scored 0.989 that way.
const grey = async (input : Buffer) => {

    let { data, info } = await sharp(input).greyscale().raw().toBuffer({
        resolveWithObject: true,
    });

    return {
        data, width: info.width, height: info.height
    };
};

/**
 * Mean SSIM over 8×8 blocks of the luminance, at full resolution. Both images must
 * have the same size. 1 means identical.
 *
 * @param {Buffer} a
 * @param {Buffer} b
 * @return {Promise<number>}
 */
export const ssim = async (a : Buffer, b : Buffer) : Promise<number> => {

    let [first, second] = [
        await grey(a), await grey(b)
    ];

    if ( first.width !== second.width || first.height !== second.height ) {
        throw new Error(`SSIM needs equal sizes, got ${first.width}×${first.height} and ${second.width}×${second.height}`);
    }

    let [x, y, width, height] = [
        first.data, second.data, first.width, first.height
    ];

    let [c1, c2, total, count] = [
        (0.01 * 255) ** 2, (0.03 * 255) ** 2, 0, 0
    ];

    for ( let top = 0; top + 8 <= height; top += 8 ) {
        for ( let left = 0; left + 8 <= width; left += 8 ) {

            let [mx, my, vx, vy, cov] = [
                0, 0, 0, 0, 0
            ];

            for ( let row = 0; row < 8; row++ ) {
                for ( let col = 0; col < 8; col++ ) {
                    let index = (top + row) * width + left + col;
                    mx += x[index];
                    my += y[index];
                }
            }

            [mx, my] = [mx / 64, my / 64];

            for ( let row = 0; row < 8; row++ ) {
                for ( let col = 0; col < 8; col++ ) {
                    let index = (top + row) * width + left + col;
                    vx += (x[index] - mx) ** 2;
                    vy += (y[index] - my) ** 2;
                    cov += (x[index] - mx) * (y[index] - my);
                }
            }

            [vx, vy, cov] = [vx / 63, vy / 63, cov / 63];

            total += ((2 * mx * my + c1) * (2 * cov + c2)) / ((mx * mx + my * my + c1) * (vx + vy + c2));
            count += 1;
        }
    }

    return total / count;
};

/**
 * How much fine structure (edges and grain) an image holds: the energy of the
 * Laplacian on the luminance. Divided by the same value of a reference, below 1
 * means blurred, above 1 sharpened or noisier.
 *
 * @param {Buffer} input
 * @return {Promise<number>}
 */
export const detailEnergy = async (input : Buffer) : Promise<number> => {

    let { data, info } = await sharp(input).greyscale().raw().toBuffer({
        resolveWithObject: true,
    });

    let [width, height, sum] = [
        info.width, info.height, 0
    ];

    for ( let y = 1; y < height - 1; y++ ) {
        for ( let x = 1; x < width - 1; x++ ) {
            let index = y * width + x;
            let value = 4 * data[index] - data[index - 1] - data[index + 1] - data[index - width] - data[index + width];
            sum += value * value;
        }
    }

    return sum / ((width - 2) * (height - 2));
};