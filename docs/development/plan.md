# Plan

coloa-js is the Node.js version of [coloa](https://github.com/vankizmann/coloa), an API
that resizes, crops and compresses images to WebP. This page sums up what was decided,
where things stand and which questions were closed. How it is built is under
[Development](/development/structure).

## Goal

A drop-in replacement for Python coloa: the same routes and answers, files as good as
reSmush.it's but smaller, at least 10 images per second on 4 cores. Later, and not part
of this version: video downscaling on its own machine, and a dashboard with login at
`/` that shows where requests come from.

## Decisions

| Topic | Decision |
|---|---|
| **Runtime** | Node 24 running `.ts` directly, Bun for packages and tests, Fastify for HTTP, pico-js for helpers |
| **Images** | sharp (libvips) for every format, mupdf for PDF pages at 300 DPI |
| **Detection** | YOLO26n as ONNX at 480 px with onnxruntime-node 1.23.2, loaded once at start; OpenAI and openvino-node were considered and dropped |
| **API** | `/size`, `/crop`, `/webp`, `/get` as in Python coloa, `GET` with `url` or `POST` with `file`; proper status codes instead of always 500; open, without key or limit per IP |
| **Inputs** | JPEG, PNG, GIF, TIFF, AVIF, WebP, PDF; up to 20 MB and 80 megapixels; first frame or page of animations and multi-page files |
| **Output** | WebP at quality 91, `icon` preset, light 3×3 sharpening, `effort` 4, metadata removed; one fixed setting for every image, chosen by eye and numbers against reSmush.it |
| **`/get` changes** | `tags[].box` added, `xpos`/`ypos` fixed, the YOLO preview image dropped |
| **`/webp`** | default quality instead of 100; a WebP source comes back unchanged |
| **Caching** | none; every request is processed anew, only `/get` writes files, under random names, kept for one hour |
| **Resources** | one container on 4 of the 8 vCPUs of the AMD VPS, 4 jobs at once, 30 waiting, then 503; about 2 GB memory |
| **Scaling out** | stateless routes, storage behind an interface (local NVMe disk now, a shared volume or S3 later), `/health` for the load balancer, clean shutdown on `SIGTERM` |
| **Agents** | no MCP server; `/` and `/llms.txt` on the server explain the API, agents call it with `curl` |
| **Docs** | VitePress on GitHub Pages: guide, API reference, development; using a running server is explained by the server itself |
| **Tests** | specs in `docs/development/tests/` first, then tests, then code; real photos in `tests/fixtures/set/` |

The reasons behind each choice are in the [Performance](/guide/performance) record, the
[Endpoints](/guide/endpoints) page and the [changelog](/changelog/1.0.0).

## Status on 2026-12-01

Built and tested; not yet deployed. Measured on the development laptop (Intel
i7-6820HQ from 2016), which is slower than the server:

| Check | Result | Target |
|---|---|---|
| Tests | all 208 pass | all |
| Quality on the photo set | SSIM 0.9882 and 126 % detail, like reSmush.it, with files 15 % smaller | reSmush.it |
| Throughput, test mix cropped to 1920×1080 | 8.5 images/s | ≥ 10 |
| Single request, idle | 380 ms | ≤ 400 ms |
| Peak memory under load | 349 MB | ≤ 2 GB |
| Detection of one image | 94–101 ms, 69 ms with all threads | ≤ 150 ms |
| Against Python coloa | resize 1.5x faster, detection 1.2–1.8x faster, start 10x faster | |
| Against PHP Imagick | resize 1.3x faster, 14–19x on an 8000×8000 photo | |
| Docker image | 505 MB, runs and stops cleanly on Linux | |

## Next steps

1. Deploy the Docker image on the server next to Python coloa.
2. Run `bun run bench` there to confirm the numbers.
3. Switch the clients over.

## Closed questions

| Question | Outcome |
|---|---|
| Does the server reach 10 images per second? | Accepted as measured: 8.5 on the slower laptop. If the server falls short, the container gets more of the 8 vCPUs. |
| Is detection fast enough? | Accepted: 94–101 ms per image on the laptop, 1.2–1.8x faster than Python coloa and without its 5 s start. The limit in GET-30 is 150 ms. `DETECT_THREADS` can make it faster if needed. |

All earlier questions, from the stack to the quality, are settled in the decisions above.
