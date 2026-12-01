<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://github.com/vankizmann/coloa-js/blob/master/assets/coloa-js-dark.svg?raw=true">
    <img width="170" src="https://github.com/vankizmann/coloa-js/blob/master/assets/coloa-js-light.svg?raw=true" alt="coloa">
  </picture>
</p>

<p align="center">
  <a href="https://hub.docker.com/r/kizmann/coloa-js">
    <img src="https://img.shields.io/docker/v/kizmann/coloa-js?sort=semver">
  </a>
  <a href="https://hub.docker.com/r/kizmann/coloa-js">
    <img src="https://img.shields.io/docker/pulls/kizmann/coloa-js.svg">
  </a>
  <br>
</p>

<p align="center">An image API that resizes, crops and converts images to small, sharp WebP files. <a href="https://vankizmann.github.io/coloa-js/">Read the docs</a></p>

## Development setup

coloa-js runs on Node 24, which runs the TypeScript sources directly, and uses Bun to
install packages and run tests.

```bash
git clone https://github.com/vankizmann/coloa-js.git
cd coloa-js
bun install
bun run dev
```

The server listens on `http://localhost:8000` and restarts on changes. Its API, with the
local address in every example, is at `http://localhost:8000/llms.txt`.

The YOLO model `weights/yolo26n.onnx` is part of the repository. To export it again,
run `scripts/export-weights.py` in Docker as its header describes; nothing else needs
Python.

## Scripts

| Script                    | Does                                                                  |
| ------------------------- | --------------------------------------------------------------------- |
| `bun run dev`             | Starts the server and restarts it on changes                          |
| `bun run start`           | Starts the server                                                     |
| `bun run test`            | Runs the tests for every spec in `docs/development/tests/`            |
| `bun run bench`           | Runs the load benchmark on Node against a real port                   |
| `bun run performance`     | Runs the photo set through coloa-js and rewrites the Performance page |
| `bun run llms`            | Writes `public/llms.txt` from the docs, as the Docker build does      |
| `bun run docs:dev`        | Serves the docs locally                                               |
| `bun run docs:build`      | Builds the docs into `.vitepress/dist`                                |

## Configuration

Settings come from the environment.

| Variable          | Default                  | Meaning                                                       |
| ----------------- | ------------------------ | ------------------------------------------------------------- |
| `APP_URL`         | `http://localhost:8000`  | Public address, used in `/get` URLs and in `/llms.txt`        |
| `PORT`, `HOST`    | `8000`, `0.0.0.0`        | Where the server listens                                      |
| `WORKERS`         | `4`                      | Image jobs at the same time, one per core                     |
| `QUEUE_WAITING`   | `30`                     | Jobs that may wait before the server answers 503              |
| `QUALITY`         | `91`                     | Default WebP quality                                          |
| `STORAGE`         | `./storage`              | Where `/get` results go, kept for one hour                    |
| `WEIGHTS`         | `./weights/yolo26n.onnx` | The YOLO model; without it detection falls back to the centre |
| `DETECT_THREADS`  | `1`                      | Threads for one detection                                     |

The full list is in the [Setup](https://vankizmann.github.io/coloa-js/development/setup) page.

## Tests first

Every route has a spec in `docs/development/tests/` with numbered cases such as
`CROP-03`. The tests in `tests/routes/` start their names with those IDs, so a failing
test points straight at its case. A change to a route updates the spec first, then the
test, then the code. Cases that measure time run locally and are skipped in CI.

## Docker

```bash
docker build -t coloa-js .
docker run -p 8000:8000 -e APP_URL=http://localhost:8000 coloa-js
```

The image installs its packages with Bun inside Linux, builds `public/llms.txt` from the
docs and runs on `node:24-slim`. Released images are on Docker Hub as
[`kizmann/coloa-js`](https://hub.docker.com/r/kizmann/coloa-js).

| Tag      | Follows             |
| -------- | ------------------- |
| `1.0.0`  | One release         |
| `1.0`    | Every 1.0.x release |
| `1`      | Every 1.x release   |
| `latest` | The newest release  |

## Releases

A release is a new `version` in `package.json`. Date the version's page in
`docs/changelog/`, push to `master`, and the release workflow runs the tests, pushes the
image to Docker Hub and tags the commit. The docs deploy on every push that changes them.

## Code style

The syntax rules come from pico-js: `.docs/SYNTAX.md` explains how they stack and
points to the files in `.docs/syntax/`. `AGENTS.md` adds the rules for tests, the
changelog and the usage text.