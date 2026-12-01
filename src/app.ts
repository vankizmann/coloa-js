import Fastify from "fastify";
import Config from "#src/plugins/config.ts";
import Errors from "#src/plugins/errors.ts";
import Detector from "#src/plugins/detector.ts";
import { Multipart, Jobs, Results } from "#src/plugins/core.ts";
import { Size, Crop, Webp, Get } from "#src/routes/images.ts";
import { Dist, Health, Usage, Public } from "#src/routes/service.ts";

/**
 * Builds the app without listening, so tests can send requests with inject().
 *
 * @param {any} options { config, logger }
 * @return {Promise<any>}
 */
export const build = async (options : any = {}) : Promise<any> => {

    let app = Fastify({
        logger: options.logger ?? true,
    });

    app.decorate('stopping', false);

    // Shared plugins first, so every route can use them.
    await app.register(Config, options);
    await app.register(Errors);
    await app.register(Multipart);
    await app.register(Jobs);
    await app.register(Results);
    await app.register(Detector);

    await app.register(Size);
    await app.register(Crop);
    await app.register(Webp);
    await app.register(Get);
    await app.register(Dist);
    await app.register(Health);
    await app.register(Usage);
    await app.register(Public);

    return app;
};