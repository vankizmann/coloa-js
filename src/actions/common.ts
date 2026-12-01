import { detectType } from "#src/services/source.ts";
import { openImage, readSize } from "#src/services/decode.ts";
import { fitSize, cropPlan } from "#src/services/geometry.ts";

/**
 * Checks the type and decides whether the job is heavy, both from the bytes and
 * the header only, before the job takes a slot.
 *
 * @param {Buffer} buffer
 * @param {any} config
 * @return {Promise<any>} { mime, heavy }
 */
export const inspect = async (buffer : Buffer, config : any) : Promise<any> => {

    let mime = await detectType(buffer);

    // A PDF page can render up to the pixel limit, and its size is only known
    // once it is opened, so it is treated as heavy.
    if ( mime === 'application/pdf' ) {
        return {
            mime, heavy: true
        };
    }

    let size = await readSize(buffer).catch(() => {
        return { width: 0, height: 0 };
    });

    return {
        mime, heavy: size.width * size.height > config.heavyPixels,
    };
};

/**
 * Scales an opened image to fit a size; never crops, never scales up. Lanczos
 * keeps edges crisp on its own; sharp's sharpen() was tried and dropped, since it
 * converts to Lab and cost 176 ms per 1920×1080 image, more than the scaling.
 *
 * @param {any} opened { image, width, height }
 * @param {Array<number|null>} size
 * @return {any} sharp instance
 */
export const fitImage = (opened : any, size : any[]) : any => {

    let target = fitSize(opened, size);

    if ( target.width === opened.width && target.height === opened.height ) {
        return opened.image;
    }

    return opened.image.resize(target.width, target.height, {
        fit: 'fill', kernel: 'lanczos3',
    });
};

/**
 * Crops an opened image to an exact size around a focus point. A size with an
 * auto side is a plain fit, as in Python coloa.
 *
 * @param {any} opened { image, width, height }
 * @param {Array<number|null>} size
 * @param {Array<number>} focus
 * @return {any} sharp instance
 */
export const cropImage = (opened : any, size : any[], focus : any[]) : any => {

    if ( size[0] === null || size[1] === null ) {
        return fitImage(opened, size);
    }

    let plan = cropPlan(opened, size, focus);

    return opened.image.resize(plan.resize.width, plan.resize.height, {
        fit: 'fill', kernel: 'lanczos3',
    }).extract(plan.extract);
};

/**
 * Fills an auto axis of a focus point with the centre.
 *
 * @param {Array<number|null>} focus
 * @return {Array<number>}
 */
export const centre = (focus : any[]) : number[] => {
    return focus.map((value : any) => value ?? 0.5);
};

export {
    openImage
};