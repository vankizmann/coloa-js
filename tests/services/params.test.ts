import { test, expect } from "bun:test";
import { parseSize, parseSizes, parseFocus, parseQuality, parseFlag, sizeName } from "#src/services/params.ts";

// Every form Python coloa's Router.param accepted stays valid.

test('size forms', () => {
    expect(parseSize('600,400')).toEqual([600, 400]);
    expect(parseSize('600:400')).toEqual([600, 400]);
    expect(parseSize('600,auto')).toEqual([600, null]);
    expect(parseSize('auto,400')).toEqual([null, 400]);
    expect(parseSize('600')).toEqual([600, null]);
    expect(parseSize(undefined)).toEqual([null, null]);
    expect(parseSize('')).toEqual([null, null]);
});

test('size errors carry status 400', () => {

    for ( let value of ['abc', '0,10', '-5', '6.5,10', '600,400,200', '9000'] ) {
        expect(() => parseSize(value)).toThrow(expect.objectContaining({ statusCode: 400 }));
    }
});

test('several sizes', () => {
    expect(parseSizes('600,400')).toEqual([[600, 400]]);
    expect(parseSizes(['600,400', '400,600'])).toEqual([[600, 400], [400, 600]]);
    expect(() => parseSizes(undefined)).toThrow(expect.objectContaining({ statusCode: 400 }));
    expect(() => parseSizes(Array(11).fill('10,10'))).toThrow(expect.objectContaining({ statusCode: 400 }));
});

test('focus forms, rounded to two decimals as in Python', () => {
    expect(parseFocus('0.75,0.25')).toEqual([0.75, 0.25]);
    expect(parseFocus('auto,0.2')).toEqual([null, 0.2]);
    expect(parseFocus('0.333,1')).toEqual([0.33, 1]);
    expect(parseFocus(undefined)).toEqual([null, null]);
    expect(() => parseFocus('1.5,0')).toThrow(expect.objectContaining({ statusCode: 400 }));
    expect(() => parseFocus('abc,0')).toThrow(expect.objectContaining({ statusCode: 400 }));
});

test('quality', () => {
    expect(parseQuality(undefined, 78)).toBe(78);
    expect(parseQuality('80', 78)).toBe(80);
    expect(() => parseQuality('0', 78)).toThrow(expect.objectContaining({ statusCode: 400 }));
    expect(() => parseQuality('101', 78)).toThrow(expect.objectContaining({ statusCode: 400 }));
});

test('flags and size names', () => {
    expect([parseFlag('1'), parseFlag('true'), parseFlag(undefined), parseFlag('0')]).toEqual([true, true, false, false]);
    expect(sizeName([1280, 720])).toBe('1280-720');
    expect(sizeName([600, null])).toBe('600-auto');
});