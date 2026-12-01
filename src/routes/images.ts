import { readSource } from "#src/services/source.ts";
import { parseSize, parseSizes, parseFocus, parseQuality, parseFlag } from "#src/services/params.ts";
import { sizeAction, cropAction, webpAction, getAction } from "#src/actions/images.ts";
import { SizeQuery, CropQuery, WebpQuery, GetQuery, GetReply } from "#src/schemas/query.ts";

// Every image route answers GET with ?url= and POST with an uploaded "file",
// with the parameters in the query string either way, as in Python coloa.
const both = (app : any, path : string, options : any, handler : any) => {

    app.get(path, options, handler);
    app.post(path, options, handler);
};

const context = (app : any) => {
    return {
        config: app.config, queue: app.queue, storage: app.storage, detector: app.detector
    };
};

const sendImage = (reply : any, result : any) => {
    return reply.type('image/webp').send(result.buffer);
};

export const Size = async (app : any) => {

    both(app, '/size', { schema: { querystring: SizeQuery } }, async (request : any, reply : any) => {

        let params = {
            size: parseSize(request.query.size, app.config.maxSide),
        };

        let buffer = await readSource(request, app.config);

        return sendImage(reply, await sizeAction(context(app), buffer, params));
    });
};

export const Crop = async (app : any) => {

    both(app, '/crop', { schema: { querystring: CropQuery } }, async (request : any, reply : any) => {

        let params = {
            size: parseSize(request.query.size, app.config.maxSide),
            focus: parseFocus(request.query.focus),
        };

        let buffer = await readSource(request, app.config);

        return sendImage(reply, await cropAction(context(app), buffer, params));
    });
};

export const Webp = async (app : any) => {

    both(app, '/webp', { schema: { querystring: WebpQuery } }, async (request : any, reply : any) => {

        let params = {
            quality: parseQuality(request.query.quality, app.config.quality),
        };

        let buffer = await readSource(request, app.config);

        return sendImage(reply, await webpAction(context(app), buffer, params));
    });
};

export const Get = async (app : any) => {

    let options = {
        schema: {
            querystring: GetQuery, response: GetReply
        },
    };

    both(app, '/get', options, async (request : any) => {

        let params = {
            sizes: parseSizes(request.query.size, app.config.maxSide, app.config.maxSizes),
            focus: parseFocus(request.query.focus),
            detect: parseFlag(request.query.detect),
        };

        let buffer = await readSource(request, app.config);

        return getAction(context(app), buffer, params);
    });
};