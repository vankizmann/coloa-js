import { fail } from "#src/services/errors.ts";

// One fixed setting for every image, chosen by eye and by numbers against
// reSmush.it on the photo set (see docs/guide/performance.md):
//
// - "icon" turns off WebP's noise shaping and deblocking filter. The "photo"
//   preset smooths grain away, up to a fifth of the fine detail on noisy photos,
//   which looked blurred next to reSmush.it.
// - smartSubsample stays off. It kept close colours apart, but cost about 300 ms
//   per 1920×1080 image, nearly half the time; one step more quality (91 instead
//   of 90, set in config) keeps colours apart better and stays twice as fast.
// - effort 4: 3 gives the same file at the same speed, 2 makes files a third
//   larger with this preset, 5 costs a quarter more time for 1 % smaller files.
export const WebpOptions = {
    effort: 4,
    preset: 'icon',
};

// A light 3×3 sharpening before the encode, for the crisp look reSmush.it's
// images have (about 125 % of the original's fine detail; this gives 123 %). A
// convolution takes 48 ms; sharp's sharpen() with a sigma converts to Lab and took
// 176 ms.
export const Sharpen = {
    width: 3,
    height: 3,
    kernel: [
        0, -0.03, 0, -0.03, 1.12, -0.03, 0, -0.03, 0
    ],
};

/**
 * Sharpens lightly and encodes once as WebP. Metadata is dropped because sharp
 * keeps none unless asked.
 *
 * @param {any} image sharp instance
 * @param {number} quality
 * @return {Promise<any>} { buffer, width, height, bytes }
 */
export const encodeWebp = async (image : any, quality : number) : Promise<any> => {

    try {

        let { data, info } = await image.convolve(Sharpen).webp({
            ...WebpOptions, quality,
        }).toBuffer({
            resolveWithObject: true,
        });

        return {
            buffer: data, width: info.width, height: info.height, bytes: info.size,
        };
    } catch ( error : any ) {

        // sharp reports broken or truncated sources only once it decodes them.
        if ( /pixel limit/i.test(error.message) ) {
            throw fail(422, 'Image exceeds the pixel limit');
        }

        throw fail(422, 'Image cannot be decoded');
    }
};