// Ported from Python coloa's Detect.focus and Detect.matches.

/**
 * The point a box pulls the focus towards. For a person it moves up towards the
 * head: Python replaced the bottom edge with (3 × top + 2 × bottom) / 5.
 *
 * @param {any} box { label, x1, y1, x2, y2 }
 * @return {Array<number>}
 */
export const boxPoint = (box : any) : number[] => {

    let bottom = box.y2;

    if ( box.label === 'person' ) {
        bottom = (box.y1 * 3 + box.y2 * 2) / 5;
    }

    return [
        (box.x1 + box.x2) / 2, (box.y1 + bottom) / 2
    ];
};

/**
 * Starts in the centre and lets each box pull the focus towards itself, a person
 * with weight 1.9, anything else with 0.1. Python walked the boxes from the
 * weakest to the strongest, so the strongest pulls last and most.
 *
 * @param {any[]} boxes best first, as readBoxes returns them
 * @return {Array<number>} x and y, rounded to two decimals
 */
export const focusPoint = (boxes : any[]) : number[] => {

    let focus = [
        0.5, 0.5
    ];

    for ( let box of [...boxes].reverse() ) {

        let point = boxPoint(box);
        let weight = box.label === 'person' ? 1.9 : 0.1;

        focus = focus.map((value : number, axis : number) => {
            return Math.round((value * (2 - weight) + point[axis] * weight) / 2 * 100) / 100;
        });
    }

    return focus;
};

/**
 * The tags /get returns. xpos and ypos are the centre of the box; Python sent
 * (xmin + ymin) / 2 and (xmax + ymax) / 2 there, which was a bug.
 *
 * @param {any[]} boxes
 * @return {any[]}
 */
export const toTags = (boxes : any[]) : any[] => {

    let round = (value : number) => {
        return Math.round(value * 10000) / 10000;
    };

    return boxes.map((box : any) => {
        return {
            label: box.label,
            rate: round(box.rate),
            xpos: round((box.x1 + box.x2) / 2),
            ypos: round((box.y1 + box.y2) / 2),
            box: [
                round(box.x1), round(box.y1), round(box.x2), round(box.y2)
            ],
        };
    });
};