# Usage

The server explains how to use it: `/` answers with a small web page for people, and
`/llms.txt` with the same content as Markdown for AI agents. Both come from the docs
pages for using coloa (Getting started, Endpoints and the page of each route), joined
by `scripts/llms.ts`, with the server's `APP_URL` in place of
`https://coloa.example.com` in every example.

Where the docs are, in development and tests, the server builds the text from them at
start. The Docker image has no docs; its build runs `scripts/llms.ts` and keeps only
the result, `public/llms.txt`. Either way the text cannot drift from the docs.

```
GET /
GET /llms.txt
```

`/` becomes the login and dashboard later; the user guide stays a part of that page.
These cases cover the guide only, and USE-01 to USE-02 will move into the dashboard spec
when it exists. `/llms.txt` stays public.

Colleagues point their agent at it with one line in `CLAUDE.md` or `AGENTS.md`:

```
For resizing or cropping images, use coloa: read https://…/llms.txt
```

## Input

| ID | Case | Request |
|---|---|---|
| USE-01 | Page | `GET /` |
| | 200, `text/html; charset=utf-8`, a complete page with title and the usage text | |
| USE-02 | Page links llms.txt | `GET /` |
| | contains a link to `/llms.txt` | |
| USE-03 | llms.txt | `GET /llms.txt` |
| | 200, `text/markdown; charset=utf-8` | |
| USE-04 | llms.txt format | `GET /llms.txt` |
| | starts with `# coloa`, then a one-line summary as a quote, then sections, as the llms.txt format asks | |
| USE-05 | Same content | `GET /` and `GET /llms.txt` |
| | the page is the Markdown rendered to HTML, every heading and example appears in both | |
| USE-06 | Examples use APP_URL | `APP_URL=https://img.example.com` |
| | every URL in both answers starts with `https://img.example.com/`, apart from example sources and links to the docs; no `coloa.example.com` left | |
| USE-07 | Every route described | `GET /llms.txt` |
| | a section for `size`, `crop`, `webp` and `get`, each with every parameter its schema accepts in its parameter table | |
| USE-08 | Every example works | each `curl` command from `/llms.txt`, run against the app |
| | each one answers 200 with what its text says it returns; downloads of `/get` results are left out, since they name files from an earlier answer | |
| USE-09 | Local files explained | `GET /llms.txt` |
| | a `curl -F file=@… -o …` example for an upload, with `--fail` | |

## Errors

| ID | Case | Request |
|---|---|---|
| USE-10 | Page stands alone | `GET /` |
| | no scripts and no external styles, fonts or images; everything inline | |
| USE-11 | Readable in dark mode | `GET /` with a dark system theme |
| | the page follows `prefers-color-scheme` | |

## Performance

| ID | Case | Request |
|---|---|---|
| USE-30 | Rendered once | 100 × `GET /` |
| | the Markdown is rendered at start, not per request; each answer ≤ 5 ms | |
| USE-31 | Not queued | `GET /` and `GET /llms.txt` while the queue is full |
| | answered right away, never 503 | |