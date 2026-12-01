import { Mix, Num, Arr } from "@kizmann/pico-js";
import { fail } from "#src/services/errors.ts";

// Parsing follows Python coloa's Router.param: "600,400", "600:400", "600,auto"
// and "600" (width only) all stay valid, so existing clients keep working.

const split = (value : any) : any[] => {

    if ( Mix.isNix(value) || value === '' ) {
        return [null, null];
    }

    let parts = String(value).split(/[,:]/);

    if ( parts.length > 2 ) {
        throw fail(400, `Expected at most two values, got "${value}"`);
    }

    return [
        parts[0], Arr.get(parts, 1, null)
    ];
};

const isAuto = (value : any) => {
    return Mix.isNix(value) || value === '' || value === 'auto';
};

/**
 * @param {any} value such as "600,auto"
 * @param {number} maxSide
 * @return {Array<number|null>} width and height, null for auto
 */
export const parseSize = (value : any, maxSide : number = 8192) : any[] => {

    return split(value).map((part : any) => {

        if ( isAuto(part) ) {
            return null;
        }

        if ( ! Mix.isInt(part) ) {
            throw fail(400, `Size "${value}" is not a number`);
        }

        let side = Num.int(part);

        if ( side < 1 || side > maxSide ) {
            throw fail(400, `Size "${value}" is out of range, each side must be between 1 and ${maxSide}`);
        }

        return side;
    });
};

/**
 * @param {any} values one or several size parameters
 * @param {number} maxSide
 * @param {number} maxSizes
 * @return {Array<Array<number|null>>}
 */
export const parseSizes = (values : any, maxSide : number = 8192, maxSizes : number = 10) : any[] => {

    let list = Mix.isNix(values) ? [] : Arr.all(values);

    if ( list.length === 0 ) {
        throw fail(400, 'At least one size is required');
    }

    if ( list.length > maxSizes ) {
        throw fail(400, `Too many sizes, the maximum is ${maxSizes}`);
    }

    return list.map((value : any) => {
        return parseSize(value, maxSide);
    });
};

/**
 * @param {any} value such as "0.75,0.25" or "auto,0.2"
 * @return {Array<number|null>} x and y from 0 to 1, null for auto
 */
export const parseFocus = (value : any) : any[] => {

    return split(value).map((part : any) => {

        if ( isAuto(part) ) {
            return null;
        }

        if ( ! /^-?\d+(\.\d+)?$/.test(part) ) {
            throw fail(400, `Focus "${value}" is not a number`);
        }

        let point = Num.float(part);

        if ( point < 0 || point > 1 ) {
            throw fail(400, `Focus "${value}" is out of range, each value must be between 0 and 1`);
        }

        // Python rounded the focus to two decimals; /get returns it, so it stays.
        return Math.round(point * 100) / 100;
    });
};

/**
 * @param {any} value
 * @param {number} fallback
 * @return {number}
 */
export const parseQuality = (value : any, fallback : number) : number => {

    if ( Mix.isNix(value) || value === '' ) {
        return fallback;
    }

    if ( ! Mix.isInt(value) || Num.int(value) < 1 || Num.int(value) > 100 ) {
        throw fail(400, `Quality "${value}" must be a whole number between 1 and 100`);
    }

    return Num.int(value);
};

/**
 * @param {any} value
 * @return {boolean}
 */
export const parseFlag = (value : any) : boolean => {
    return value === true || value === 'true' || value === '1' || value === 1;
};

/**
 * Name of a size in /get results and URLs, as Python built it: "1280-720", "600-auto".
 *
 * @param {Array<number|null>} size
 * @return {string}
 */
export const sizeName = (size : any[]) : string => {

    let [width, height] = [
        size[0] ?? 'auto', size[1] ?? 'auto'
    ];

    return width + '-' + height;
};