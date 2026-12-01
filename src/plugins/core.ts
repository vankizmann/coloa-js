import fp from "fastify-plugin";
import multipart from "@fastify/multipart";
import sharp from "sharp";
import { Queue } from "#src/services/queue.ts";
import { Storage } from "#src/services/storage.ts";

// Each job gets one core: sharp works single-threaded per image, so four jobs on
// four cores never fight over them, and a lone job still runs at full speed.
sharp.concurrency(1);

export const Multipart = fp(async (app : any) => {

    await app.register(multipart, {
        limits: {
            fileSize: app.config.maxBytes, files: 1, fields: 10
        },
    });
}, {
    name: 'multipart', dependencies: ['config'],
});

export const Jobs = fp(async (app : any) => {

    app.decorate('queue', new Queue(app.config));

    // Running jobs finish before the process exits; new ones are refused by
    // the stopping flag in the health check and the load balancer.
    app.addHook('onClose', async () => {
        await app.queue.drain();
    });
}, {
    name: 'queue', dependencies: ['config'],
});

export const Results = fp(async (app : any) => {

    let storage = new Storage(app.config);

    app.decorate('storage', storage);

    let timer = setInterval(() => {
        storage.cleanup().catch((error : any) => app.log.warn(error, 'cleanup failed'));
    }, app.config.cleanupSeconds * 1000);

    timer.unref();

    app.addHook('onClose', async () => {
        clearInterval(timer);
    });
}, {
    name: 'storage', dependencies: ['config'],
});