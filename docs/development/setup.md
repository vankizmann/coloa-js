# Setup

coloa-js is the Node.js version of coloa. It runs on Node 24 and uses Bun to install
packages and run tests. How to use a running server is explained by the server itself,
at `/` and `/llms.txt`; these docs cover developing it.

## Install

```bash
bun install
```

The YOLO model `weights/yolo26n.onnx` is in the repository. To export it again, for
example at another input size, run `scripts/export-weights.py` in Docker as its header
describes; it needs PyTorch, which nothing else does.

## Run

```bash
bun run dev      # node --watch src/server.ts, restarts on changes
bun run start    # node src/server.ts
```

The server listens on port 8000. Settings come from the environment:

| Variable | Default | Meaning |
|---|---|---|
| `APP_URL` | `http://localhost:8000` | Public address, used in `/get` URLs and the usage page |
| `PORT`, `HOST` | `8000`, `0.0.0.0` | Where the server listens |
| `WORKERS` | `4` | Jobs that run at the same time, one per core |
| `QUEUE_WAITING` | `30` | Jobs that may wait before the server answers 503 |
| `QUALITY` | `91` | Default WebP quality, matched to reSmush.it on the photo set |
| `MAX_BYTES`, `MAX_PIXELS` | 20 MB, 80 MP | Limits per source |
| `STORAGE` | `./storage` | Where `/get` results go |
| `RESULT_TTL_SECONDS` | `3600` | How long `/get` results stay |
| `FETCH_TIMEOUT_MS` | `10000` | Timeout for `url` sources |
| `WEIGHTS` | `./weights/yolo26n.onnx` | The YOLO model; without it detection falls back to the centre |
| `DETECT_THREADS` | `1` | Threads for one detection; more make it faster but take cores from other jobs |

## Test

```bash
bun run test     # every spec in docs/development/tests/, about 30 s
bun run bench    # the Load spec: node tests/load/run.ts [seconds] [connections]
bun run performance  # the photo set through coloa-js, next to reSmush.it, into the Performance page
bun run llms     # writes public/llms.txt from the docs, as the Docker build does
```

The first test run writes the generated fixtures to `tests/fixtures/.generated/`. Real
photos for the size target go into `tests/fixtures/set/`.

## Docker

```bash
docker compose up                 # the released image from Docker Hub
docker build -t coloa-js .        # an image from the working copy
```

`docker-compose.yml` runs [`kizmann/coloa-js:latest`](https://hub.docker.com/r/kizmann/coloa-js), the newest release. The image
installs its packages with Bun inside Linux, builds `public/llms.txt` from the docs and
runs on `node:24-slim`. Stop it with `docker compose stop`: running jobs finish first.

## Performance page

`bun run performance` runs the photos in `tests/fixtures/set/` through the current code
at `size=1280,auto` and rewrites the results on the
[Performance](/guide/performance) page. It also writes the images the sliders show, one
folder per photo in `docs/public/compare/`:

| File | What it is |
|---|---|
| `source.jpg` | the original from `tests/fixtures/set/`, unchanged, 2400×1600 |
| `coloa.webp` | what coloa-js answers, 1280 px wide |
| `resmush.jpg` | what reSmush.it answers for the same photo, 1280 px wide |

reSmush.it is only asked for photos without a `resmush.jpg`; `bun run performance
--resmush` asks it again for all of them, which needs the network. The output width is
the constant `Width` at the top of `scripts/performance.ts`.

The example slider on the home page uses the files of `average-person`, so a run changes
it too. Run the script after any change to the image handling, so the page and the
sliders show the current state.

## Release

A release is a new `version` in `package.json`, as in pico-js. On every push to
`master` the workflow `.github/workflows/release.yml` runs the tests (without the
ones that measure time, which depend on the machine), and when the version has no tag
yet it:

1. builds the Docker image for `linux/amd64`,
2. pushes it to Docker Hub as `1.2.3`, `1.2`, `1` and `latest`,
3. tags the commit `v1.2.3`.

The tag comes last, so a failed push is simply tried again by the next run. To
release:

1. Raise `version` in `package.json`.
2. Set the date on the version's page in `docs/changelog/`, such as
   `Released 2026-12-01.`, and start the next page for what follows.
3. Push to `master`.

The workflow needs two secrets in the GitHub repository settings: `DOCKERHUB_USERNAME`
and `DOCKERHUB_TOKEN`, an access token from Docker Hub with read and write rights. The
image goes to [`kizmann/coloa-js`](https://hub.docker.com/r/kizmann/coloa-js) unless the repository variable `DOCKERHUB_IMAGE` names
another.

```bash
docker pull kizmann/coloa-js:1       # follows every 1.x release
docker pull kizmann/coloa-js:1.0.0   # one release
```

## Docs

```bash
bun run docs:dev
```