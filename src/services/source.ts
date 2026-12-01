import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { fileTypeFromBuffer } from "file-type";
import { fail, HttpError } from "#src/services/errors.ts";

export const Accepted = [
    'image/jpeg', 'image/png', 'image/gif', 'image/tiff', 'image/avif', 'image/webp', 'application/pdf'
];

// Addresses a request from the internet must never make us fetch: loopback,
// private networks, link-local (cloud metadata lives there) and the like.
const Private = new BlockList();

Private.addSubnet('0.0.0.0', 8, 'ipv4');
Private.addSubnet('10.0.0.0', 8, 'ipv4');
Private.addSubnet('100.64.0.0', 10, 'ipv4');
Private.addSubnet('127.0.0.0', 8, 'ipv4');
Private.addSubnet('169.254.0.0', 16, 'ipv4');
Private.addSubnet('172.16.0.0', 12, 'ipv4');
Private.addSubnet('192.168.0.0', 16, 'ipv4');
Private.addSubnet('::', 128, 'ipv6');
Private.addSubnet('::1', 128, 'ipv6');
Private.addSubnet('fc00::', 7, 'ipv6');
Private.addSubnet('fe80::', 10, 'ipv6');

const isPrivate = (address : string) => {

    let mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);

    if ( mapped ) {
        return Private.check(mapped[1], 'ipv4');
    }

    return Private.check(address, isIP(address) === 6 ? 'ipv6' : 'ipv4');
};

/**
 * Throws unless every address the host resolves to is public. The fetch resolves
 * the name again, so a host that changes its answer in between could still slip
 * through; the check stops plain links to internal addresses.
 *
 * @param {URL} url
 * @return {Promise<void>}
 */
const checkHost = async (url : URL) : Promise<void> => {

    let host = url.hostname.replace(/^\[|\]$/g, '');

    let addresses = isIP(host) ? [{ address: host }] : await lookup(host, {
        all: true,
    }).catch(() => {
        throw fail(502, `Host "${host}" cannot be resolved`);
    });

    for ( let entry of addresses ) {
        if ( isPrivate(entry.address) ) {
            throw fail(400, `URL "${url.href}" points to a private address`);
        }
    }
};

/**
 * Reads a response body but stops as soon as it grows past the limit, so a huge
 * remote file is never held in memory.
 *
 * @param {Response} response
 * @param {number} maxBytes
 * @return {Promise<Buffer>}
 */
const readLimited = async (response : any, maxBytes : number) : Promise<Buffer> => {

    let declared = Number(response.headers.get('content-length') || 0);

    if ( declared > maxBytes ) {
        throw fail(413, `File is larger than ${maxBytes} bytes`);
    }

    let [chunks, total] = [
        [] as Buffer[], 0
    ];

    for await ( let chunk of response.body ) {

        total += chunk.length;

        if ( total > maxBytes ) {
            await response.body.cancel().catch(() => null);
            throw fail(413, `File is larger than ${maxBytes} bytes`);
        }

        chunks.push(Buffer.from(chunk));
    }

    return Buffer.concat(chunks);
};

/**
 * @param {string} href
 * @param {any} options config
 * @return {Promise<Buffer>}
 */
export const fetchSource = async (href : string, options : any) : Promise<Buffer> => {

    let url : URL;

    try {
        url = new URL(href);
    } catch {
        throw fail(400, `URL "${href}" is not valid`);
    }

    let signal = AbortSignal.timeout(options.fetchTimeoutMs);

    // Redirects are followed by hand so every hop passes the private address check.
    for ( let hop = 0; hop <= options.fetchRedirects; hop++ ) {

        if ( url.protocol !== 'http:' && url.protocol !== 'https:' ) {
            throw fail(400, `URL "${url.href}" must use http or https`);
        }

        // Tests serve their fixtures from localhost and exempt that one name.
        if ( ! options.allowHosts.includes(url.hostname) ) {
            await checkHost(url);
        }

        let response : any;

        try {
            response = await fetch(url, {
                redirect: 'manual', signal,
            });
        } catch ( error : any ) {

            if ( error.name === 'TimeoutError' ) {
                throw fail(504, `URL "${url.href}" did not answer within ${options.fetchTimeoutMs} ms`);
            }

            throw fail(502, `URL "${url.href}" cannot be reached`);
        }

        if ( response.status >= 300 && response.status < 400 && response.headers.get('location') ) {
            url = new URL(response.headers.get('location'), url);
            continue;
        }

        if ( response.status !== 200 ) {
            throw fail(502, `File cannot be retrieved: ${response.status}`);
        }

        try {
            return await readLimited(response, options.maxBytes);
        } catch ( error : any ) {

            if ( error instanceof HttpError ) {
                throw error;
            }

            throw fail(error.name === 'TimeoutError' ? 504 : 502, `URL "${url.href}" broke off while sending`);
        }
    }

    throw fail(502, `URL "${href}" redirects more than ${options.fetchRedirects} times`);
};

/**
 * Reads the image of a request: the uploaded file of a POST, or the url of a GET.
 *
 * @param {any} request
 * @param {any} options config
 * @return {Promise<Buffer>}
 */
export const readSource = async (request : any, options : any) : Promise<Buffer> => {

    if ( request.isMultipart && request.isMultipart() ) {

        let file = await request.file();

        if ( ! file ) {
            throw fail(400, 'Field "file" is missing');
        }

        let buffer = await file.toBuffer();

        if ( file.file.truncated ) {
            throw fail(413, `File is larger than ${options.maxBytes} bytes`);
        }

        return buffer;
    }

    if ( ! request.query.url ) {
        throw fail(400, 'Send an image as "file" in a POST, or its address as "url"');
    }

    return fetchSource(request.query.url, options);
};

/**
 * Reads the type from the bytes, never from a name or header.
 *
 * @param {Buffer} buffer
 * @return {Promise<string>} the mime type
 */
export const detectType = async (buffer : Buffer) : Promise<string> => {

    let type = await fileTypeFromBuffer(buffer);
    let mime = type ? type.mime : 'unknown';

    if ( ! Accepted.includes(mime) ) {
        throw fail(415, `Mime "${mime}" not supported, accepted are JPEG, PNG, GIF, TIFF, AVIF, WebP and PDF`);
    }

    return mime;
};