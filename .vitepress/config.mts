import { defineConfig } from "vitepress";
import { readdirSync } from "node:fs";
import { join } from "node:path";

// GitHub Pages serves the project under /coloa-js/; a custom domain serves it
// from the root, so the workflow can override the base without a code change.
const base = process.env.DOCS_BASE || '/coloa-js/';

const docsDir = join(import.meta.dirname, '..', 'docs');

// Pages in a folder become sidebar items without a config edit; the title is
// read from the first heading so file names can stay short.
const pages = (folder : string, sort : any = null) => {

    let files = readdirSync(join(docsDir, folder))
        .filter((file) => /\.md$/.test(file) && file !== 'index.md')
        .map((file) => file.replace(/\.md$/, ''));

    if ( sort ) {
        files = files.sort(sort);
    }

    return files.map((file) => {
        return {
            text: file, link: '/' + folder + '/' + file,
        };
    });
};

// Each version has its own page in docs/changelog, newest first.
const versions = pages('changelog', (a : string, b : string) => {
    return b.localeCompare(a, 'en', { numeric: true });
});

const guideItems = [
    {
        text: 'Getting started', link: '/guide/getting-started',
    },
    {
        text: 'Endpoints', link: '/guide/endpoints',
    },
    {
        text: 'Performance', link: '/guide/performance',
    },
];

const apiItems = [
    {
        text: 'size', link: '/api/size',
    },
    {
        text: 'crop', link: '/api/crop',
    },
    {
        text: 'webp', link: '/api/webp',
    },
    {
        text: 'get', link: '/api/get',
    },
    {
        text: 'health', link: '/api/health',
    },
    {
        text: 'llms.txt', link: '/api/usage',
    },
];

// The test specs, one per route, listed after the page that explains them.
const developmentItems = [
    {
        text: 'Setup', link: '/development/setup',
    },
    {
        text: 'Comparison', link: '/development/comparison',
    },
    {
        text: 'Plan', link: '/development/plan',
    },
    {
        text: 'Structure', link: '/development/structure',
    },
    {
        text: 'How tests work', link: '/development/tests/',
    },
];

const specItems = pages('development/tests');

const nav = [
    {
        text: 'Guide', link: '/guide/getting-started',
    },
    {
        text: 'API', link: '/api/size',
    },
    {
        text: 'Development', link: '/development/setup',
    },
    {
        text: 'Changelog', link: versions[0].link,
    },
    {
        text: 'Docker Hub', link: 'https://hub.docker.com/r/kizmann/coloa-js',
    },
];

const socialLinks = [
    {
        icon: 'github', link: 'https://github.com/vankizmann/coloa-js',
    },
];

const sidebar = [
    {
        text: 'Guide',
        items: guideItems,
    },
    {
        text: 'API',
        items: apiItems,
    },
    {
        text: 'Development',
        items: developmentItems,
    },
    {
        text: 'Test specs',
        items: specItems,
    },
    {
        text: 'Changelog',
        items: versions,
    },
];

// Spec tables give each case two rows: ID, case and request first, then the
// expectation in the middle cell with the outer cells left empty. Markdown has
// no colspan, so this rule turns such a row into one cell across the table.
const expectationRows = (md : any) => {
    md.core.ruler.push('expectation-rows', (state : any) => {

        let tokens = state.tokens;

        for ( let index = 0; index < tokens.length; index++ ) {

            if ( tokens[index].type !== 'tr_open' ) {
                continue;
            }

            let end = index;

            while ( tokens[end].type !== 'tr_close' ) {
                end++;
            }

            // A cell is td_open, inline and td_close, so a row of three cells
            // holds nine tokens between tr_open and tr_close.
            let cells = tokens.slice(index + 1, end);

            if ( cells.length !== 9 || cells[0].type !== 'td_open' ) {
                continue;
            }

            if ( cells[1].content !== '' || cells[7].content !== '' || cells[4].content === '' ) {
                continue;
            }

            tokens[index].attrJoin('class', 'expectation');
            cells[3].attrSet('colspan', '3');

            // A cell takes no margin, so the inset box is a div inside it.
            let open = new state.Token('html_inline', '', 0);
            let close = new state.Token('html_inline', '', 0);

            open.content = '<div class="expectation-box">';
            close.content = '</div>';

            cells[4].children = [open, ...cells[4].children, close];

            tokens.splice(index + 1, 9, cells[3], cells[4], cells[5]);
        }
    });
};

// The repository root is the VitePress root, so config and build output live
// in /.vitepress while the pages stay in /docs.
export default defineConfig({
    base: base,
    srcDir: 'docs',
    title: 'coloa-js',
    description: 'Image API to resize, crop and compress images to WebP.',
    cleanUrls: true,
    lastUpdated: true,
    markdown: {
        config: expectationRows,
    },
    head: [
        ['link', { rel: 'icon', type: 'image/svg+xml', href: base + 'favicon.svg' }],
    ],
    themeConfig: {
        // The logo carries the wordmark, so the text title is hidden.
        logo: {
            light: '/logo-light.svg', dark: '/logo-dark.svg',
        },
        siteTitle: false,
        nav: nav,
        sidebar: sidebar,
        outline: 'deep',
        socialLinks: socialLinks,
        search: {
            provider: 'local',
        },
    },
});