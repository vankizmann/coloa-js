import { test, expect } from "bun:test";
import { fitSize, cropPlan } from "#src/services/geometry.ts";

const source = {
    width: 4000, height: 3000
};

test('fit keeps the aspect ratio and never scales up', () => {
    expect(fitSize(source, [600, null])).toEqual({ width: 600, height: 450 });
    expect(fitSize(source, [null, 600])).toEqual({ width: 800, height: 600 });
    expect(fitSize(source, [600, 600])).toEqual({ width: 600, height: 450 });
    expect(fitSize(source, [null, null])).toEqual({ width: 4000, height: 3000 });
    expect(fitSize({ width: 800, height: 600 }, [1920, null])).toEqual({ width: 800, height: 600 });
});

test('crop is always exactly the target size', () => {

    for ( let size of [[600, 600], [720, 1280], [1920, 1080], [1, 1], [3999, 7]] ) {
        for ( let focus of [[0, 0], [0.5, 0.5], [1, 1], [0.33, 0.77]] ) {

            let plan = cropPlan(source, size, focus);

            expect([plan.extract.width, plan.extract.height]).toEqual(size);
            expect(plan.extract.left + plan.extract.width).toBeLessThanOrEqual(plan.resize.width);
            expect(plan.extract.top + plan.extract.height).toBeLessThanOrEqual(plan.resize.height);
            expect(Math.min(plan.extract.left, plan.extract.top)).toBeGreaterThanOrEqual(0);
        }
    }
});

test('crop box sits at the edges for edge focus points', () => {

    let topRight = cropPlan(source, [600, 600], [1, 0]);

    expect(topRight.resize).toEqual({ width: 800, height: 600 });
    expect(topRight.extract).toEqual({ left: 200, top: 0, width: 600, height: 600 });
    expect(cropPlan(source, [600, 600], [0, 1]).extract.left).toBe(0);
    expect(cropPlan(source, [600, 600], [0.5, 0.5]).extract.left).toBe(100);
});

test('a target larger than the source shrinks to the largest crop of its ratio', () => {

    let plan = cropPlan({ width: 800, height: 600 }, [1920, 1080], [0.5, 0.5]);

    expect(plan.resize).toEqual({ width: 800, height: 600 });
    expect(plan.extract).toEqual({ left: 0, top: 75, width: 800, height: 450 });
});