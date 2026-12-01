import fp from "fastify-plugin";
import { existsSync } from "node:fs";
import * as ort from "onnxruntime-node";
import { prepare, readBoxes, blank, InputSize } from "#src/services/yolo.ts";

/**
 * Holds the YOLO model for the whole life of the process. It loads in the
 * background so the server can listen right away; /health reports "starting"
 * until the model is warmed up, and detection waits for it.
 */
export class Detector
{
    /**
     * @type {string}
     */
    status : string = 'starting';

    /**
     * @type {any}
     */
    session : any = null;

    /**
     * @type {Promise<void>}
     */
    loading : Promise<void>;

    /**
     * @type {any}
     */
    log : any;

    constructor(weights : string, log : any, threads : number = 1)
    {
        this.log = log;
        this.loading = this.load(weights, threads);
    }

    async load(weights : string, threads : number = 1) : Promise<void>
    {
        if ( ! existsSync(weights) ) {
            this.log.warn(`YOLO weights not found at ${weights}, detection falls back to the centre`);
            this.status = 'missing';
            return;
        }

        try {

            // One thread per inference by default, like every other job, so
            // detection never takes a core from a running image job.
            this.session = await ort.InferenceSession.create(weights, {
                intraOpNumThreads: threads, interOpNumThreads: 1,
            });

            await this.run(blank(), {
                width: InputSize, height: InputSize,
            });

            this.status = 'ready';
        } catch ( error : any ) {
            this.log.error(error, 'YOLO model failed to load, detection falls back to the centre');
            [this.session, this.status] = [null, 'missing'];
        }
    }

    /**
     * @param {any} image sharp instance
     * @param {any} size { width, height } of the image
     * @return {Promise<any[]>}
     */
    async run(image : any, size : any) : Promise<any[]>
    {
        let prepared = await prepare(image);

        let input = new ort.Tensor('float32', prepared.tensor, [1, 3, InputSize, InputSize]);
        let result = await this.session.run({ images: input });
        let output = result[this.session.outputNames[0]];

        return readBoxes(output.data, output.dims[2], size);
    }

    /**
     * Boxes of everything found in the image, from 0 to 1. Without a model the
     * list is empty, so callers fall back to the centre.
     *
     * @param {any} image sharp instance, upright
     * @param {any} size { width, height } of the upright image
     * @return {Promise<any[]>}
     */
    async detect(image : any, size : any) : Promise<any[]>
    {
        await this.loading;

        if ( ! this.session ) {
            return [];
        }

        return this.run(image, size);
    }

    async close() : Promise<void>
    {
        await this.loading;

        if ( this.session ) {
            await this.session.release();
        }
    }
}

export default fp(async (app : any) => {

    app.decorate('detector', new Detector(app.config.weights, app.log, app.config.detectThreads));

    app.addHook('onClose', async () => {
        await app.detector.close();
    });
}, {
    name: 'detector', dependencies: ['config'],
});