// Pure size math, kept apart from sharp so it can be tested with numbers alone.
// Neither function ever scales up: a source smaller than the target keeps its
// pixels, as in Python coloa.

/**
 * Size that fits inside the target while keeping the aspect ratio.
 *
 * @param {any} source { width, height }
 * @param {Array<number|null>} size width and height, null for auto
 * @return {any} { width, height }
 */
export const fitSize = (source : any, size : any[]) : any => {

    let [width, height] = size;

    if ( width === null && height === null ) {
        return {
            width: source.width, height: source.height
        };
    }

    let scales = [
        width === null ? Infinity : width / source.width,
        height === null ? Infinity : height / source.height,
    ];

    let scale = Math.min(1, ...scales);

    return {
        width: Math.max(1, Math.round(source.width * scale)),
        height: Math.max(1, Math.round(source.height * scale)),
    };
};

/**
 * How to crop a source to an exact size around a focus point: scale the source
 * so it covers the target, then cut the target out with the focus point as close
 * to the middle as the edges allow. When the source is smaller than the target,
 * the target shrinks to the largest crop of its aspect ratio the source holds.
 *
 * @param {any} source { width, height }
 * @param {Array<number>} size width and height
 * @param {Array<number>} focus x and y from 0 to 1
 * @return {any} { resize: { width, height }, extract: { left, top, width, height } }
 */
export const cropPlan = (source : any, size : any[], focus : any[]) : any => {

    let [width, height] = size;

    let scale = Math.max(width / source.width, height / source.height);

    if ( scale > 1 ) {

        [width, height] = [
            Math.max(1, Math.round(width / scale)), Math.max(1, Math.round(height / scale))
        ];

        scale = 1;
    }

    // Rounding can leave the scaled source a pixel short of the target; the
    // target always wins so the output size is exact.
    let resize = {
        width: Math.max(width, Math.round(source.width * scale)),
        height: Math.max(height, Math.round(source.height * scale)),
    };

    let place = (point : number, full : number, part : number) => {
        return Math.min(full - part, Math.max(0, Math.round(point * full - part / 2)));
    };

    return {
        resize,
        extract: {
            left: place(focus[0], resize.width, width),
            top: place(focus[1], resize.height, height),
            width,
            height,
        },
    };
};