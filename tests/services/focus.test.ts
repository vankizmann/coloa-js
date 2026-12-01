import { test, expect } from "bun:test";
import { boxPoint, focusPoint, toTags } from "#src/services/focus.ts";
import { readBoxes, InputSize } from "#src/services/yolo.ts";

const person = {
    label: 'person', rate: 0.9, x1: 0.2, y1: 0.1, x2: 0.4, y2: 0.9
};

test('a person pulls towards the head', () => {

    let [x, y] = boxPoint(person);

    expect(x).toBeCloseTo(0.3, 6);
    expect(y).toBeCloseTo((0.1 + (0.1 * 3 + 0.9 * 2) / 5) / 2, 6);
    expect(boxPoint({ ...person, label: 'cat' })[1]).toBeCloseTo(0.5, 6);
});

test('focus follows the Python weighting', () => {

    // One person: (0.5 × 0.1 + point × 1.9) / 2, rounded to two decimals.
    let [x, y] = focusPoint([person]);
    let point = boxPoint(person);

    expect(x).toBe(Math.round((0.5 * 0.1 + point[0] * 1.9) / 2 * 100) / 100);
    expect(y).toBe(Math.round((0.5 * 0.1 + point[1] * 1.9) / 2 * 100) / 100);
    expect(focusPoint([])).toEqual([0.5, 0.5]);
});

test('an object barely moves the focus', () => {

    let [x] = focusPoint([{ ...person, label: 'cup', x1: 0.9, x2: 1 }]);

    expect(x).toBeLessThan(0.55);
});

test('tags carry the box and its centre', () => {
    expect(toTags([person])).toEqual([
        { label: 'person', rate: 0.9, xpos: 0.3, ypos: 0.5, box: [0.2, 0.1, 0.4, 0.9] },
    ]);
});

test('model output becomes source boxes, overlaps removed', () => {

    let count = 3;
    let output = new Float32Array(84 * count);

    // Two strong overlapping persons and one weak dog, in a square source.
    let candidates = [
        [240, 240, 100, 200, 0, 0.9],
        [242, 241, 100, 200, 0, 0.8],
        [100, 100, 50, 50, 16, 0.3],
    ];

    candidates.forEach(([cx, cy, w, h, label, score], index) => {
        output[index] = cx;
        output[count + index] = cy;
        output[count * 2 + index] = w;
        output[count * 3 + index] = h;
        output[(4 + label) * count + index] = score;
    });

    let boxes = readBoxes(output, count, { width: InputSize, height: InputSize });

    expect(boxes.length).toBe(1);
    expect(boxes[0].label).toBe('person');
    expect(boxes[0].x1).toBeCloseTo(190 / InputSize, 4);
    expect(boxes[0].y2).toBeCloseTo(340 / InputSize, 4);
});