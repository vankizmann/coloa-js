import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "#src/app.ts";
import { generate } from "./generate.ts";

export const AppUrl = 'http://coloa.test';

/**
 * Builds a fresh app per test file, with its own storage folder and the fixture
 * server on localhost allowed. The model is loaded before the first test.
 *
 * @param {any} config overrides
 * @return {Promise<any>} the app, with close() that also removes its storage
 */
export const makeApp = async (config : any = {}) : Promise<any> => {

    await generate();

    let storage = await mkdtemp(join(tmpdir(), 'coloa-test-'));

    let app = await build({
        logger: false,
        config: {
            appUrl: AppUrl, storage, allowHosts: ['localhost'], ...config,
        },
    });

    await app.ready();
    await app.detector.loading;

    let close = app.close.bind(app);

    app.shutdown = async () => {
        await close();
        await rm(storage, { recursive: true, force: true });
    };

    return app;
};