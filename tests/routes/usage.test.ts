import { test, expect, beforeAll, afterAll } from "bun:test";
import { makeApp, AppUrl } from "../support/app.ts";
import { timedTest } from "../support/timing.ts";
import { startRemote } from "../support/remote.ts";
import { send } from "../support/send.ts";
import { fixture } from "../support/generate.ts";
import { DocsUrl } from "../../scripts/llms.ts";

// Spec: docs/development/tests/usage.md
let [app, remote, markdown, page] = [
    null as any, null as any, '', ''
];

beforeAll(async () => {
    remote = await startRemote();
    app = await makeApp();
    markdown = (await app.inject({ method: 'GET', url: '/llms.txt' })).body;
    page = (await app.inject({ method: 'GET', url: '/' })).body;
}, 60000);

afterAll(async () => {
    await Promise.all([app.shutdown(), remote.close()]);
});

// Example files in the docs and the fixtures that stand in for them.
const Files : any = {
    'photo.jpg': 'small.jpg',
    'photo.png': 'alpha.png',
    'team.jpg': 'person-left.jpg',
    'screenshot.png': 'screenshot.png',
};

test('USE-01 page', async () => {

    let response = await app.inject({ method: 'GET', url: '/' });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(page).toContain('<title>coloa</title>');
    expect(page).toContain('<h2');
});

test('USE-02 page links llms.txt', () => {
    expect(page).toContain('href="/llms.txt"');
});

test('USE-03 llms.txt', async () => {

    let response = await app.inject({ method: 'GET', url: '/llms.txt' });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('text/markdown; charset=utf-8');
});

test('USE-04 llms.txt format', () => {
    expect(markdown).toMatch(/^# coloa\n\n> .+\n\n/);
    expect(markdown).toContain('\n## ');
});

test('USE-05 page and llms.txt have the same content', () => {

    for ( let heading of markdown.match(/^#+ .+$/gm) as string[] ) {
        expect(page).toContain(heading.replace(/^#+ /, '').replace(/`([^`]+)`/g, '<code>$1</code>'));
    }

    for ( let command of markdown.match(/^curl .+$/gm) as string[] ) {
        expect(page).toContain(command.replaceAll('"', '&quot;').replaceAll('&', '&amp;').replaceAll('&amp;quot;', '&quot;'));
    }
});

test('USE-06 examples use APP_URL', () => {

    for ( let text of [markdown, page] ) {

        expect(text).not.toContain('coloa.example.com');

        // Besides the server itself: example sources and links to the docs.
        for ( let url of text.match(/https?:\/\/[^\s"'<)`]+/g) as string[] ) {
            if ( ! url.startsWith('https://example.com/') && ! url.startsWith(DocsUrl) ) {
                expect(url.startsWith(AppUrl)).toBe(true);
            }
        }
    }
});

test('USE-07 every route and parameter described', () => {

    let parameters : any = {
        size: ['url', 'file', 'size'],
        crop: ['url', 'file', 'size', 'focus'],
        webp: ['url', 'file', 'quality'],
        get: ['url', 'file', 'size', 'focus', 'detect'],
    };

    for ( let [route, names] of Object.entries(parameters) as any[] ) {

        let section = markdown.split(`\n## ${route}\n`)[1].split('\n## ')[0];

        for ( let name of names ) {
            expect(section).toContain(`| \`${name}\` |`);
        }
    }
});

test('USE-08 every example works', async () => {

    let commands = markdown.match(/^curl .+$/gm) as string[];

    expect(commands.length).toBeGreaterThanOrEqual(4);

    for ( let command of commands ) {

        let target = new URL(command.match(/"([^"]+)"/)![1]);

        // Downloads of /get results name files from an earlier answer.
        if ( target.pathname.startsWith('/dist/') ) {
            continue;
        }

        let upload = command.match(/-F file=@(\S+)/);
        let query = Object.fromEntries(target.searchParams);
        let source : any = {};

        if ( upload ) {
            source.file = fixture(Files[upload[1]]);
        }

        if ( query.url ) {
            source.url = remote.url('/files/' + Files[query.url.split('/').pop() as string]);
            delete query.url;
        }

        let sizes = target.searchParams.getAll('size');

        if ( sizes.length > 1 ) {
            query.size = sizes;
        }

        let response = await send(app, target.pathname, query, source);

        expect(response.statusCode).toBe(200);
    }
}, 30000);

test('USE-09 local files explained', () => {
    expect(markdown).toMatch(/curl --fail -F file=@\S+ "[^"]+" -o \S+/);
});

test('USE-10 page stands alone', () => {
    expect(page).not.toContain('<script');
    expect(page).not.toMatch(/<link[^>]+href="http/);
    expect(page).not.toMatch(/src="http/);
    expect(page).not.toContain('@import');
});

test('USE-11 readable in dark mode', () => {
    expect(page).toContain('prefers-color-scheme: dark');
});

timedTest('USE-30 rendered once, answered fast', async () => {

    let started = performance.now();

    for ( let index = 0; index < 100; index++ ) {
        await app.inject({ method: 'GET', url: '/' });
    }

    let average = (performance.now() - started) / 100;

    console.log(`USE-30 average: ${average.toFixed(2)} ms`);
    expect(average).toBeLessThanOrEqual(5);
});

test('USE-31 not queued', async () => {

    let release : any = null;
    let done = new Promise((resolve) => release = resolve);
    let filled = [...Array(app.config.workers + app.config.waiting).keys()].map(() => app.queue.run(() => done));

    expect((await app.inject({ method: 'GET', url: '/' })).statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: '/llms.txt' })).statusCode).toBe(200);

    release();
    await Promise.all(filled);
});