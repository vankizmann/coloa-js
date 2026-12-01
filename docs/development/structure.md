# Structure

How the app is laid out. It follows what Fastify recommends: shared things are plugins
decorated onto the app, routes only handle HTTP, and the app is built by a factory so
tests can run it without opening a port. The image work lives in plain modules that
know nothing about Fastify.

## Folders

```
coloa-js/
├── src/
│   ├── server.ts               # entry: builds the app, listens, shuts down on SIGTERM
│   ├── app.ts                  # app factory: registers plugins, then routes
│   ├── plugins/                # shared across all routes, wrapped with fastify-plugin
│   │   ├── config.ts           # environment and build() options → app.config
│   │   ├── errors.ts           # error handler: status from the error, {"detail": …} body
│   │   ├── core.ts             # uploads (20 MB), app.queue, app.storage and its cleanup timer
│   │   └── detector.ts         # loads and warms up YOLO in the background → app.detector
│   ├── routes/
│   │   ├── images.ts           # GET and POST /size, /crop, /webp, /get
│   │   └── service.ts          # /dist/… results, /health, / and /llms.txt
│   ├── schemas/
│   │   └── query.ts            # query parameters of each route, the JSON of /get
│   ├── actions/                # what a route does, callable without HTTP
│   │   ├── images.ts           # sizeAction, cropAction, webpAction, getAction
│   │   └── common.ts           # inspect a source, fit and crop an opened image
│   ├── services/               # plain modules without Fastify, tested on their own
│   │   ├── errors.ts           # HttpError: an error that carries its status code
│   │   ├── params.ts           # parses size, focus and quality like Python's Router.param
│   │   ├── source.ts           # reads the upload or fetches the URL, checks type, size and address
│   │   ├── decode.ts           # opens an image with sharp, renders the first PDF page with mupdf
│   │   ├── geometry.ts         # fit and crop sizes, crop box around the focus point
│   │   ├── encode.ts           # the fixed WebP settings
│   │   ├── queue.ts            # job slots, waiting list, heavy-job lane
│   │   ├── storage.ts          # /get results under random names, cleanup after one hour
│   │   ├── yolo.ts             # pixels to tensor, model output to boxes, NMS
│   │   └── focus.ts            # boxes to focus point and tags, the Python weighting
│   └── templates/
│       └── index.html          # the HTML frame for /, replaced by the dashboard later
├── public/                     # served at the web root; dotfiles are not served
│   └── llms.txt                # built from the docs by scripts/llms.ts in the Docker image; not in git
├── tests/                      # full tree under Tests below
├── weights/
│   └── yolo26n.onnx            # exported once by scripts/export-weights.py
├── scripts/
│   ├── export-weights.py       # YOLO26n → ONNX at 480 px, run in Docker
│   ├── performance.ts          # runs the photo set through coloa-js, writes the Performance page and its slider images
│   └── llms.ts                 # joins the docs pages for using coloa into the text of /llms.txt
├── assets/                     # logos for the README, like pico-js and nano-ui; the docs use docs/public
├── storage/                    # /get results, not in git
├── Dockerfile
└── docker-compose.yml
```

## What goes where

| Folder | Holds | Knows Fastify |
|---|---|---|
| `plugins/` | What every route uses: config, queue, storage, model. Each decorates the app (`app.queue`, `app.storage`, `app.detector`) and cleans up in an `onClose` hook. | Yes |
| `routes/` | Only the HTTP side: parse parameters, read the source, call an action, send the answer. | Yes |
| `schemas/` | Which query parameters a route takes. The values are text; the services parse and range-check them so the messages can say what is wrong. | Yes |
| `actions/` | One function per route: check the source, queue the job, run the services, and for `/get` store the results. Takes the queue, storage and detector as a context, so the video worker can call it later without HTTP. | No |
| `services/` | All the image work, as functions and classes on buffers and numbers. | No |
| `templates/` | HTML templates, for now the frame of the page at `/`. | No |
| `public/` (in the root) | Files served as they are at the web root. `llms.txt` is the exception: the server serves it with its `APP_URL` in place of the example address, and builds it from the docs at start wherever the docs are. | – |

## Registration order

```ts
// src/app.ts
await app.register(Config, options);
await app.register(Errors);
await app.register(Multipart);
await app.register(Jobs);
await app.register(Results);
await app.register(Detector);

await app.register(Size);
await app.register(Crop);
await app.register(Webp);
await app.register(Get);
await app.register(Dist);
await app.register(Health);
await app.register(Usage);
```

Shared plugins come first so every route can use them. They are registered by hand
rather than with `@fastify/autoload`: the list is short, needs no extra package and
shows the order.

## One request, step by step

`GET /crop?url=…&size=600,600&focus=0.75,0.25`

| Step | Where | What happens |
|---|---|---|
| 1 | `schemas/query.ts` | Fastify checks that only known parameters arrive, as text. |
| 2 | `routes/images.ts` | `size` and `focus` are parsed by `services/params.ts`; a wrong value answers 400 before anything is downloaded. |
| 3 | `services/source.ts` | The source is fetched (or read from the upload) with a 10 s timeout, a 20 MB limit and the private address check, then its type is read from the bytes. This happens **before** the queue, so a download never holds a slot. |
| 4 | `actions/common.ts` | The header tells the pixel count; above 25 MP the job is heavy and may only use one slot. |
| 5 | `app.queue` | The job waits for a free slot; with 30 waiting the answer is 503. |
| 6 | `services/decode.ts`, `actions/common.ts`, `services/encode.ts` | Decode upright and first frame only, refuse above 80 MP, scale with Lanczos, cut out around the focus point, encode once as WebP. |
| 7 | `routes/images.ts` | The WebP is sent back. Nothing is written to disk. |

`/get` runs steps 3–6 with every size in the same job, asks `app.detector` once when
`detect=1`, writes each result to `app.storage` under a new random name and answers
with the URLs.

## Results on disk

Only `/get` writes files, under `/dist/<size>/<name>.webp` as in Python, with a random
name, so a URL handed out once never shows another image later:

```
storage/1280-720/7c1e9b42-….webp   →   https://…/dist/1280-720/7c1e9b42-….webp
```

Every request gets new names, since coloa cannot tell whether the source has changed.
A timer removes files older than one hour.

## Shutdown

On `SIGTERM` the health check answers `stopping`, the server stops taking connections,
running jobs finish and the process ends on its own. It never calls `process.exit()`:
onnxruntime aborts with "mutex lock failed" when the process is torn down while a model
is loaded, so `close-with-grace`, which exits that way, is not used. A 30 s fallback
forces the exit only if something hangs.

## Tests

```
tests/
├── routes/                         # one file per spec in docs/development/tests/, same name
│   ├── source.test.ts              # SRC-*, every case against /size, /crop, /webp, /get
│   ├── pdf.test.ts                 # PDF-*
│   ├── size.test.ts                # SIZE-*
│   ├── crop.test.ts                # CROP-*
│   ├── webp.test.ts                # WEBP-*
│   ├── get.test.ts                 # GET-*
│   ├── health.test.ts              # HEALTH-*
│   └── usage.test.ts               # USE-*, also runs every curl example from /llms.txt
├── services/                       # unit tests of src/services/, no app, no HTTP
│   ├── params.test.ts              # size, focus and quality parsing
│   ├── geometry.test.ts            # fit and crop sizes, crop box at the edges
│   ├── focus.test.ts               # focus weighting, tags, model output to boxes and NMS
│   └── queue.test.ts               # slots, order, 503, heavy lane, storage names and cleanup
├── load/
│   └── run.ts                      # LOAD-*: starts the server under Node, runs autocannon
├── support/
│   ├── app.ts                      # builds a test app with its own storage folder
│   ├── remote.ts                   # local web server for URL cases: files, errors, slow, oversize, redirect
│   ├── send.ts                     # requests through app.inject(), uploads as FormData
│   ├── measure.ts                  # format, size, alpha, metadata, pixel colour and SSIM of an output
│   ├── quality.ts                  # the quality set, uncompressed references, medians
│   └── generate.ts                 # writes the generated fixtures before the first test
└── fixtures/
    ├── photos/
    │   └── person.jpg              # 1200×1600, one person; in git, most fixtures derive from it
    ├── set/                        # real photos for the size target (SIZE-21, CROP-21)
    └── .generated/                 # written by support/generate.ts, not in git
```

| Folder | Runs with | What it proves |
|---|---|---|
| `routes/` | `bun run test` | The specs: every case ID from `docs/development/tests/` is one test, sent through `app.inject()` without a network. |
| `services/` | `bun run test` | The pieces on their own, so a failing spec points at the part that broke. |
| `load/` | `bun run bench` | The numbers from the [Load](/development/tests/load) spec, on Node against a real port. |

- **Generated fixtures:** apart from `person.jpg`, every fixture is written at the start
  of a run: photos at the sizes the specs need, a colour grid that shows where a crop
  came from, every accepted format, PDFs (with mupdf), broken files, the 21 MB file and
  the 100 MP bomb.
- **URL cases without the internet:** `support/remote.ts` runs on `localhost`, which the
  test app exempts from the private address check with `allowHosts`. The SRC-19 cases
  use an app without the exemption, and the redirect case proves that a redirect to a
  private address is caught.
- **Real model:** tests use `weights/yolo26n.onnx`. GET-13 builds an app with a missing
  weights path.