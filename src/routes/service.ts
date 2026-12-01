import { createReadStream, existsSync } from "node:fs";
import { stat, readFile } from "node:fs/promises";
import { join } from "node:path";
import { marked } from "marked";

// Files served at the web root, such as llms.txt, and the HTML templates.
export const PublicDir = join(import.meta.dirname, '..', '..', 'public');
export const TemplateDir = join(import.meta.dirname, '..', 'templates');

/**
 * /dist/:size/:name serves the files /get wrote, while they last.
 */
export const Dist = async (app : any) => {

    app.get('/dist/:size/:name', async (request : any, reply : any) => {

        let path = app.storage.path(request.params.size, request.params.name);
        let info = path ? await stat(path).catch(() => null) : null;

        if ( ! info ) {
            return reply.code(404).send({
                detail: 'Not Found',
            });
        }

        return reply.type('image/webp').header('content-length', info.size).send(createReadStream(path as string));
    });
};

/**
 * /health tells Docker and a load balancer whether to send requests here. It
 * never waits for the queue.
 */
export const Health = async (app : any) => {

    app.get('/health', async (request : any, reply : any) => {

        let status = 'ready';

        if ( app.detector.status === 'starting' ) {
            status = 'starting';
        }

        if ( app.stopping ) {
            status = 'stopping';
        }

        return reply.code(status === 'ready' ? 200 : 503).send({
            status, detector: app.detector.status, ...app.queue.stats(),
        });
    });
};

// The docs use this address in every example; the server puts its own in place.
export const ExampleUrl = 'https://coloa.example.com';

/**
 * The text comes from the docs. Where they are, in development and tests, it is
 * built from them at start, so it is never stale. The Docker image has no docs:
 * there scripts/llms.ts wrote public/llms.txt while the image was made.
 *
 * @return {Promise<string>}
 */
const loadLlms = async () : Promise<string> => {

    if ( existsSync(join(PublicDir, '..', 'docs')) ) {

        let { buildLlms } = await import("../../scripts/llms.ts");

        return buildLlms();
    }

    return readFile(join(PublicDir, 'llms.txt'), 'utf8');
};

/**
 * Everything in public/ at the web root, for files that need no processing. Routes
 * registered elsewhere win, so /llms.txt keeps its address replacement; dotfiles
 * such as .gitkeep are not served.
 */
export const Public = async (app : any) => {

    let { default: staticFiles } = await import("@fastify/static");

    await app.register(staticFiles, {
        root: PublicDir, prefix: '/', index: false, wildcard: true,
    });
};

/**
 * / and /llms.txt explain how to use this server, for people and for agents. Both
 * come from the docs with the server's address filled in, rendered once at start.
 */
export const Usage = async (app : any) => {

    let [markdown, frame] = [
        await loadLlms(), await readFile(join(TemplateDir, 'index.html'), 'utf8')
    ];

    markdown = markdown.replaceAll(ExampleUrl, app.config.appUrl);

    let page = frame.replace('{{CONTENT}}', await marked.parse(markdown));

    app.get('/', async (request : any, reply : any) => {
        return reply.type('text/html; charset=utf-8').send(page);
    });

    app.get('/llms.txt', async (request : any, reply : any) => {
        return reply.type('text/markdown; charset=utf-8').send(markdown);
    });
};
