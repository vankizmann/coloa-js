import { mkdir, writeFile, readdir, stat, rm, rmdir } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

// Result names are random and unguessable, so one URL never shows another
// request's image. crypto.randomUUID is used over Hash.uuid from pico-js because
// the names must not be predictable.
export const SizeName = /^(\d+|auto)-(\d+|auto)$/;
export const FileName = /^[0-9a-f-]{36}\.webp$/;

/**
 * Keeps /get results on disk for a limited time. Only /get writes here; the other
 * routes answer with the image itself.
 */
export class Storage
{
    /**
     * @type {any}
     */
    options : any;

    constructor(options : any)
    {
        this.options = options;
    }

    /**
     * @param {string} size such as "1280-720"
     * @param {Buffer} buffer
     * @return {Promise<string>} the public URL
     */
    async write(size : string, buffer : Buffer) : Promise<string>
    {
        let [folder, name] = [
            join(this.options.storage, size), randomUUID() + '.webp'
        ];

        await mkdir(folder, {
            recursive: true,
        });

        await writeFile(join(folder, name), buffer);

        return this.options.appUrl + '/dist/' + size + '/' + name;
    }

    /**
     * @param {string} size
     * @param {string} name
     * @return {string|null}
     */
    path(size : string, name : string) : string | null
    {
        if ( ! SizeName.test(size) || ! FileName.test(name) ) {
            return null;
        }

        return join(this.options.storage, size, name);
    }

    /**
     * Removes results older than the time to live and the folders they leave empty.
     *
     * @param {number} now
     * @return {Promise<number>} the number of removed files
     */
    async cleanup(now : number = Date.now()) : Promise<number>
    {
        let [removed, limit] = [
            0, now - this.options.resultTtlSeconds * 1000
        ];

        let folders = await readdir(this.options.storage).catch(() => {
            return [];
        });

        for ( let folder of folders ) {

            let path = join(this.options.storage, folder);
            let files = await readdir(path).catch(() => []);

            for ( let file of files ) {

                let info = await stat(join(path, file));

                if ( info.mtimeMs < limit ) {
                    await rm(join(path, file), { force: true });
                    removed += 1;
                }
            }

            await rmdir(path).catch(() => null);
        }

        return removed;
    }
}