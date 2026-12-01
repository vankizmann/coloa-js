import sharp from "sharp";

// COCO class names in the order the model was trained on.
export const Labels = [
    'person', 'bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train', 'truck', 'boat', 'traffic light',
    'fire hydrant', 'stop sign', 'parking meter', 'bench', 'bird', 'cat', 'dog', 'horse', 'sheep', 'cow',
    'elephant', 'bear', 'zebra', 'giraffe', 'backpack', 'umbrella', 'handbag', 'tie', 'suitcase', 'frisbee',
    'skis', 'snowboard', 'sports ball', 'kite', 'baseball bat', 'baseball glove', 'skateboard', 'surfboard', 'tennis racket', 'bottle',
    'wine glass', 'cup', 'fork', 'knife', 'spoon', 'bowl', 'banana', 'apple', 'sandwich', 'orange',
    'broccoli', 'carrot', 'hot dog', 'pizza', 'donut', 'cake', 'chair', 'couch', 'potted plant', 'bed',
    'dining table', 'toilet', 'tv', 'laptop', 'mouse', 'remote', 'keyboard', 'cell phone', 'microwave', 'oven',
    'toaster', 'sink', 'refrigerator', 'book', 'clock', 'vase', 'scissors', 'teddy bear', 'hair drier', 'toothbrush'
];

export const InputSize = 480;

// Python kept only matches above 0.5.
export const MinScore = 0.5;

const Overlap = 0.45;

/**
 * Scales the image into a 480×480 square with grey bars (letterbox), as YOLO was
 * trained, and lays the pixels out as the model reads them: three planes of
 * floats from 0 to 1.
 *
 * @param {any} image sharp instance
 * @return {Promise<any>} { tensor, scale, padX, padY, width, height }
 */
export const prepare = async (image : any) : Promise<any> => {

    let { data, info } = await image.clone().resize(InputSize, InputSize, {
        fit: 'contain', background: { r: 114, g: 114, b: 114 }, kernel: 'linear',
    }).removeAlpha().raw().toBuffer({
        resolveWithObject: true,
    });

    let [plane, tensor] = [
        InputSize * InputSize, new Float32Array(3 * InputSize * InputSize)
    ];

    for ( let index = 0; index < plane; index++ ) {
        tensor[index] = data[index * 3] / 255;
        tensor[plane + index] = data[index * 3 + 1] / 255;
        tensor[plane * 2 + index] = data[index * 3 + 2] / 255;
    }

    return {
        tensor, info,
    };
};

const overlap = (a : any, b : any) => {

    let width = Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1));
    let height = Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));
    let shared = width * height;

    return shared / ((a.x2 - a.x1) * (a.y2 - a.y1) + (b.x2 - b.x1) * (b.y2 - b.y1) - shared);
};

/**
 * Turns the model output [1, 84, 4725] into boxes from 0 to 1 of the source image.
 * Each column is one candidate: centre x, centre y, width, height in input pixels,
 * then 80 class scores. Overlapping boxes of the same class keep only the best.
 *
 * @param {Float32Array} output
 * @param {number} count candidates, 4725 at 480 px
 * @param {any} source { width, height } of the image before letterboxing
 * @return {any[]} { label, rate, x1, y1, x2, y2 }, best first
 */
export const readBoxes = (output : Float32Array, count : number, source : any) : any[] => {

    let scale = Math.min(InputSize / source.width, InputSize / source.height);

    let [padX, padY] = [
        (InputSize - source.width * scale) / 2, (InputSize - source.height * scale) / 2
    ];

    let toSource = (value : number, pad : number, full : number) => {
        return Math.min(1, Math.max(0, (value - pad) / scale / full));
    };

    let candidates : any[] = [];

    for ( let index = 0; index < count; index++ ) {

        let [best, rate] = [
            0, 0
        ];

        for ( let label = 0; label < 80; label++ ) {

            let score = output[(4 + label) * count + index];

            if ( score > rate ) {
                [best, rate] = [label, score];
            }
        }

        if ( rate < MinScore ) {
            continue;
        }

        let [cx, cy, w, h] = [
            output[index], output[count + index], output[count * 2 + index], output[count * 3 + index]
        ];

        candidates.push({
            label: Labels[best],
            rate,
            x1: toSource(cx - w / 2, padX, source.width),
            y1: toSource(cy - h / 2, padY, source.height),
            x2: toSource(cx + w / 2, padX, source.width),
            y2: toSource(cy + h / 2, padY, source.height),
        });
    }

    candidates.sort((a, b) => b.rate - a.rate);

    let kept : any[] = [];

    for ( let box of candidates ) {

        let covered = kept.some((other : any) => {
            return other.label === box.label && overlap(other, box) > Overlap;
        });

        if ( ! covered ) {
            kept.push(box);
        }
    }

    return kept;
};

/**
 * @return {any} a sharp image of one colour, for the warm-up run
 */
export const blank = () : any => {
    return sharp({
        create: {
            width: InputSize, height: InputSize, channels: 3, background: { r: 114, g: 114, b: 114 }
        },
    });
};