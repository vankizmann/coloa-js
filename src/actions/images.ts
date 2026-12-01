import { inspect, openImage, fitImage, cropImage, centre } from "#src/actions/common.ts";
import { readSize } from "#src/services/decode.ts";
import { encodeWebp } from "#src/services/encode.ts";
import { sizeName } from "#src/services/params.ts";
import { focusPoint, toTags } from "#src/services/focus.ts";

// One function per route. The routes only read parameters and send the answer;
// everything here takes the app's services as a context, so it runs without HTTP.

/**
 * /size: scale to fit, keep the aspect ratio.
 *
 * @param {any} context { config, queue }
 * @param {Buffer} buffer
 * @param {any} params { size }
 * @return {Promise<any>} { buffer, width, height, bytes }
 */
export const sizeAction = async (context : any, buffer : Buffer, params : any) : Promise<any> => {

    let source = await inspect(buffer, context.config);

    return context.queue.run(async () => {

        let opened = await openImage(buffer, source.mime, context.config);

        return encodeWebp(fitImage(opened, params.size), context.config.quality);
    }, source.heavy);
};

/**
 * /crop: exact size around a focus point.
 *
 * @param {any} context { config, queue }
 * @param {Buffer} buffer
 * @param {any} params { size, focus }
 * @return {Promise<any>}
 */
export const cropAction = async (context : any, buffer : Buffer, params : any) : Promise<any> => {

    let source = await inspect(buffer, context.config);

    return context.queue.run(async () => {

        let opened = await openImage(buffer, source.mime, context.config);
        let image = cropImage(opened, params.size, centre(params.focus));

        return encodeWebp(image, context.config.quality);
    }, source.heavy);
};

/**
 * /webp: convert at the original size. A WebP source needs no conversion and
 * comes back as it was sent.
 *
 * @param {any} context { config, queue }
 * @param {Buffer} buffer
 * @param {any} params { quality }
 * @return {Promise<any>}
 */
export const webpAction = async (context : any, buffer : Buffer, params : any) : Promise<any> => {

    let source = await inspect(buffer, context.config);

    if ( source.mime === 'image/webp' ) {

        let size = await readSize(buffer);

        return {
            buffer, width: size.width, height: size.height, bytes: buffer.length,
        };
    }

    return context.queue.run(async () => {

        let opened = await openImage(buffer, source.mime, context.config);

        return encodeWebp(opened.image, params.quality);
    }, source.heavy);
};

/**
 * /get: several crops of one image, stored on disk, answered with their URLs.
 * Detection runs once for all sizes; a given focus wins over it, but the tags
 * are still returned.
 *
 * @param {any} context { config, queue, storage, detector }
 * @param {Buffer} buffer
 * @param {any} params { sizes, focus, detect }
 * @return {Promise<any>} { urls, focus, tags? }
 */
export const getAction = async (context : any, buffer : Buffer, params : any) : Promise<any> => {

    let source = await inspect(buffer, context.config);

    return context.queue.run(async () => {

        let opened = await openImage(buffer, source.mime, context.config);
        let [result, focus] = [{} as any, params.focus];

        if ( params.detect ) {

            let boxes = await context.detector.detect(opened.image.clone(), opened);

            if ( focus[0] === null && focus[1] === null ) {
                focus = focusPoint(boxes);
            }

            result.tags = toTags(boxes);
        }

        focus = centre(focus);

        let urls : any = {};

        for ( let size of params.sizes ) {

            let copy = {
                ...opened, image: opened.image.clone(),
            };

            let encoded = await encodeWebp(cropImage(copy, size, focus), context.config.quality);

            urls[sizeName(size)] = await context.storage.write(sizeName(size), encoded.buffer);
        }

        result.urls = urls;

        result.focus = {
            x: focus[0], y: focus[1]
        };

        return result;
    }, source.heavy);
};