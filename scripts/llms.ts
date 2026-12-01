import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Builds public/llms.txt, which the server serves as /llms.txt (and renders at /),
// from the docs pages for using coloa, so the server never drifts from the docs:
//
//   bun run llms
//
// The pages use https://coloa.example.com in every example; the server replaces it
// with its APP_URL at start. The Docker build runs this; in development the server
// builds the same text from the docs on its own.

const Root = join(import.meta.dirname, '..');
const DocsDir = join(Root, 'docs');

export const Target = join(Root, 'public', 'llms.txt');

// The address the docs are published at, for links to pages that are not part of
// llms.txt, such as the changelog.
export const DocsUrl = process.env.DOCS_URL || 'https://vankizmann.github.io/coloa-js/';

// The pages for using coloa, in reading order. Development pages stay out: an agent
// that calls the API needs none of them.
export const LlmsPages = [
    'guide/getting-started',
    'guide/endpoints',
    'api/size',
    'api/crop',
    'api/webp',
    'api/get',
    'api/health',
    'api/usage',
];

const Intro = `# coloa

> coloa is an HTTP API that resizes, crops and converts images to small, sharp WebP files. Send an image as a web address (GET with \`url\`) or as a file (POST with the multipart field \`file\`) and get the finished WebP back.

The server runs at https://coloa.example.com and needs no key. Call it with \`curl\`, for example \`curl --fail -F file=@photo.jpg "https://coloa.example.com/size?size=1920,auto" -o photo.webp\`.

## Which route to use

- Scale to fit, keep the aspect ratio: \`/size?size=1920,auto\`
- Exact size, cropped around a point: \`/crop?size=1200,630&focus=0.5,0.3\`
- Convert to WebP without scaling: \`/webp\`
- Several sizes at once, optionally keeping people in the picture with object detection: \`/get?size=1280,720&size=720,1280&detect=1\`, answers JSON with URLs that last one hour

The rest of this file is the getting-started guide and the reference of every route.`;

// Sentences that only point developers at the test specs, also when they wrap.
const SpecSentence = /\s*The cases (this route has to meet )?are in the\s+\[[^\]]+\]\(\/development\/tests\/[^)]*\)\./g;

/**
 * Turns one docs page into a section of the single file: headings one level
 * down, links between the included pages as plain text (the content is all here),
 * links to other docs pages as full addresses, and pointers to the test specs
 * removed.
 *
 * @param {string} source
 * @return {string}
 */
const section = (source : string) : string => {

    let lines = source.replace(SpecSentence, '').split('\n');
    let [output, inCode] = [
        [] as string[], false
    ];

    for ( let index = 0; index < lines.length; index++ ) {

        let line = lines[index];

        if ( line.startsWith('```') ) {
            inCode = ! inCode;
        }

        if ( ! inCode && /^#{1,5} /.test(line) ) {
            line = '#' + line;
        }

        if ( ! inCode ) {
            line = line.replace(/\[([^\]]+)\]\(\/([^)#]*?)\/?(#[^)]*)?\)/g, (match, text, path, anchor) => {

                if ( LlmsPages.includes(path) || /\.txt$/.test(path) ) {
                    return text;
                }

                return `[${text}](${DocsUrl}${path}${anchor || ''})`;
            });
        }

        output.push(line);
    }

    return output.join('\n').trim();
};

/**
 * @return {Promise<string>} the content of public/llms.txt
 */
export const buildLlms = async () : Promise<string> => {

    let sections = [
        Intro,
    ];

    for ( let page of LlmsPages ) {
        sections.push(section(await readFile(join(DocsDir, page + '.md'), 'utf8')));
    }

    return sections.join('\n\n') + '\n';
};

if ( process.argv[1] === fileURLToPath(import.meta.url) ) {

    await writeFile(Target, await buildLlms());

    console.log(`Wrote ${Target.replace(Root + '/', '')}`);
}