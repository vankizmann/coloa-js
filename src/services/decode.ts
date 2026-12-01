import sharp from "sharp";
import * as mupdf from "mupdf";
import { fail, HttpError } from "#src/services/errors.ts";

// Python rendered PDF pages at 300 DPI; PDF units are points, 72 per inch.
const PdfDpi = 300;

/**
 * Renders the first page of a PDF to raw RGB on white. Pages that would exceed the
 * pixel limit at 300 DPI, such as posters, are rendered at the highest DPI that fits.
 *
 * @param {Buffer} buffer
 * @param {any} options config
 * @return {any} { data, width, height, channels }
 */
export const renderPdf = (buffer : Buffer, options : any) : any => {

    let document : any;

    try {
        document = mupdf.Document.openDocument(buffer, 'application/pdf');
    } catch {
        throw fail(422, 'PDF cannot be read');
    }

    if ( document.needsPassword() ) {
        throw fail(422, 'PDF is password protected');
    }

    let pages = 0;

    try {
        pages = document.countPages();
    } catch {
        throw fail(422, 'PDF cannot be read');
    }

    if ( pages === 0 ) {
        throw fail(422, 'PDF has no pages');
    }

    try {

        let page = document.loadPage(0);
        let [x0, y0, x1, y1] = page.getBounds();

        let scale = PdfDpi / 72;
        let pixels = (x1 - x0) * scale * (y1 - y0) * scale;

        if ( pixels > options.maxPixels ) {
            scale *= Math.sqrt(options.maxPixels / pixels) * 0.999;
        }

        let pixmap = page.toPixmap(mupdf.Matrix.scale(scale, scale), mupdf.ColorSpace.DeviceRGB, false, true);

        let [width, height, stride] = [
            pixmap.getWidth(), pixmap.getHeight(), pixmap.getStride()
        ];

        let data = Buffer.from(pixmap.getPixels());

        // mupdf may pad rows; sharp expects them packed.
        if ( stride !== width * 3 ) {

            let packed = Buffer.alloc(width * height * 3);

            for ( let row = 0; row < height; row++ ) {
                data.copy(packed, row * width * 3, row * stride, row * stride + width * 3);
            }

            data = packed;
        }

        return {
            data, width, height, channels: 3,
        };
    } catch ( error : any ) {

        if ( error instanceof HttpError ) {
            throw error;
        }

        throw fail(422, 'PDF cannot be rendered');
    }
};

/**
 * Opens a source as a sharp image, upright and with its first frame or page only.
 * The pixel limit is checked from the header, before anything is decoded.
 *
 * @param {Buffer} buffer
 * @param {string} mime
 * @param {any} options config
 * @return {Promise<any>} { image, width, height }
 */
export const openImage = async (buffer : Buffer, mime : string, options : any) : Promise<any> => {

    if ( mime === 'application/pdf' ) {

        let raw = renderPdf(buffer, options);

        let image = sharp(raw.data, {
            raw: {
                width: raw.width, height: raw.height, channels: raw.channels
            },
        });

        return {
            image, width: raw.width, height: raw.height
        };
    }

    let metadata : any;

    try {
        metadata = await sharp(buffer).metadata();
    } catch {
        throw fail(422, 'Image cannot be read');
    }

    let [width, height] = [
        metadata.autoOrient?.width ?? metadata.width, metadata.autoOrient?.height ?? metadata.height
    ];

    if ( width * height > options.maxPixels ) {
        throw fail(422, `Image has ${width * height} pixels, the limit is ${options.maxPixels}`);
    }

    // pages: 1 keeps only the first frame of an animation or a multi-page TIFF.
    let image = sharp(buffer, {
        limitInputPixels: options.maxPixels, pages: 1,
    });

    return {
        image: image.autoOrient(), width, height,
    };
};

/**
 * @param {Buffer} buffer
 * @return {Promise<any>} { width, height } of the stored image, before rotation
 */
export const readSize = async (buffer : Buffer) : Promise<any> => {

    let metadata = await sharp(buffer).metadata();

    return {
        width: metadata.autoOrient?.width ?? metadata.width,
        height: metadata.autoOrient?.height ?? metadata.height,
    };
};