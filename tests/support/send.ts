import { readFile } from "node:fs/promises";
import { basename } from "node:path";

/**
 * Sends a request through app.inject(), without a network. The source is an
 * uploaded file (POST) or a URL (GET), as a client would send it.
 *
 * @param {any} app
 * @param {string} route such as "/crop"
 * @param {any} query other parameters, arrays become repeated keys
 * @param {any} source { file, name } or { url } or nothing
 * @return {Promise<any>} the inject response
 */
export const send = async (app : any, route : string, query : any = {}, source : any = {}) : Promise<any> => {

    let search = new URLSearchParams();

    for ( let [key, value] of Object.entries(query) as any[] ) {
        for ( let entry of [].concat(value) ) {
            search.append(key, String(entry));
        }
    }

    if ( source.url ) {
        search.append('url', source.url);
    }

    let path = route + (search.size ? '?' + search.toString() : '');

    if ( ! source.file ) {
        return app.inject({
            method: 'GET', url: path,
        });
    }

    let form = new FormData();
    let data = Buffer.isBuffer(source.file) ? source.file : await readFile(source.file);

    form.append('file', new Blob([data]), source.name || (Buffer.isBuffer(source.file) ? 'upload.bin' : basename(source.file)));

    return app.inject({
        method: 'POST', url: path, body: form,
    });
};