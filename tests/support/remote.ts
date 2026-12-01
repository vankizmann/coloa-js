import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fixture } from "./generate.ts";

/**
 * A local web server for the URL cases, so tests never need the internet.
 *
 *   /files/<name>          a generated fixture
 *   /status/<code>         answers with that status
 *   /slow                  answers after 15 seconds
 *   /oversize              streams 21 MB without announcing the length
 *   /oversize-declared     announces 21 MB in Content-Length
 *   /redirect?to=<url>     302 to the given address
 *
 * @return {Promise<any>} { url(path), close() }
 */
export const startRemote = async () : Promise<any> => {

    let timers : any[] = [];

    let server = createServer(async (request : any, response : any) => {

        let url = new URL(request.url, 'http://localhost');
        let [, kind, name] = url.pathname.split('/');

        if ( kind === 'files' ) {

            let body = await readFile(fixture(name)).catch(() => null);

            response.writeHead(body ? 200 : 404).end(body);
            return;
        }

        if ( kind === 'status' ) {
            response.writeHead(Number(name)).end('remote error');
            return;
        }

        if ( kind === 'slow' ) {
            timers.push(setTimeout(() => response.writeHead(200).end('late'), 15000));
            return;
        }

        if ( kind === 'oversize' || kind === 'oversize-declared' ) {

            let [chunk, total] = [
                Buffer.alloc(1024 * 1024), 21
            ];

            response.writeHead(200, kind === 'oversize-declared' ? { 'content-length': total * chunk.length } : {});

            for ( let index = 0; index < total && ! response.destroyed; index++ ) {
                response.write(chunk);
                await new Promise((resolve) => setImmediate(resolve));
            }

            response.end();
            return;
        }

        if ( kind === 'redirect' ) {
            response.writeHead(302, { location: url.searchParams.get('to') }).end();
            return;
        }

        response.writeHead(404).end();
    });

    await new Promise((resolve) => server.listen(0, 'localhost', () => resolve(null)));

    let port = (server.address() as any).port;

    return {
        port,
        url: (path : string) => `http://localhost:${port}${path}`,
        close: async () => {
            timers.forEach((timer) => clearTimeout(timer));
            server.closeAllConnections();
            await new Promise((resolve) => server.close(() => resolve(null)));
        },
    };
};