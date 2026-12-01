import fp from "fastify-plugin";
import { Mix, Num } from "@kizmann/pico-js";

// Every setting comes from the environment, so containers differ only in their
// variables. Options passed to build() win, which is how tests set their own.
export const Defaults = {
    appUrl: 'http://localhost:8000',
    host: '0.0.0.0',
    port: 8000,
    workers: 4,
    waiting: 30,
    heavyPixels: 25000000,
    maxBytes: 20 * 1024 * 1024,
    maxPixels: 80000000,
    maxSide: 8192,
    maxSizes: 10,
    quality: 91,
    storage: './storage',
    resultTtlSeconds: 3600,
    cleanupSeconds: 300,
    fetchTimeoutMs: 10000,
    fetchRedirects: 5,
    weights: './weights/yolo26n.onnx',
    detectThreads: 1,
    allowHosts: [] as string[],
};

const fromEnv = (env : any) => {

    let config : any = {};

    let read = (name : string, key : string, parse : any = null) => {

        if ( Mix.isEmpty(env[name]) ) {
            return;
        }

        config[key] = parse ? parse(env[name]) : env[name];
    };

    read('APP_URL', 'appUrl');
    read('HOST', 'host');
    read('PORT', 'port', Num.int);
    read('WORKERS', 'workers', Num.int);
    read('QUEUE_WAITING', 'waiting', Num.int);
    read('MAX_BYTES', 'maxBytes', Num.int);
    read('MAX_PIXELS', 'maxPixels', Num.int);
    read('QUALITY', 'quality', Num.int);
    read('STORAGE', 'storage');
    read('RESULT_TTL_SECONDS', 'resultTtlSeconds', Num.int);
    read('FETCH_TIMEOUT_MS', 'fetchTimeoutMs', Num.int);
    read('WEIGHTS', 'weights');
    read('DETECT_THREADS', 'detectThreads', Num.int);

    return config;
};

export const makeConfig = (options : any = {}, env : any = process.env) => {

    let config = {
        ...Defaults, ...fromEnv(env), ...options
    };

    // Result URLs are built by appending paths, so a trailing slash would double up.
    config.appUrl = config.appUrl.replace(/\/+$/, '');

    return config;
};

export default fp(async (app : any, options : any) => {
    app.decorate('config', makeConfig(options.config));
}, {
    name: 'config',
});