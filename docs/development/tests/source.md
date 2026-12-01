# Source

How every image route gets its image: as an upload or from a URL. The cases here hold
for `/size`, `/crop`, `/webp` and `/get` alike, so `tests/source.test.ts` runs each case
against all four routes.

The routes keep the paths and parameters of the Python coloa. Status codes change on
purpose: Python answered every error with `500`, coloa-js answers with the code that
names the problem.

## Input

| ID | Case | Request |
|---|---|---|
| SRC-01 | Upload as multipart | `POST` with field `file` |
| | 200, image processed | |
| SRC-02 | Image from a URL | `GET ?url=https://…/photo.jpg` |
| | 200, same output as SRC-01 for the same image | |
| SRC-03 | Type read from content, not name | JPEG uploaded as `photo.png` |
| | 200, treated as JPEG | |
| SRC-04 | EXIF orientation applied | portrait JPEG stored landscape with orientation 6 |
| | output is portrait | |
| SRC-05 | Metadata removed | JPEG with EXIF and GPS |
| | output carries no EXIF and no GPS | |

## Errors

| ID | Case | Request |
|---|---|---|
| SRC-10 | Neither upload nor URL | `GET` without `url` |
| | 400 with error message | |
| SRC-11 | Upload over 20 MB | 21 MB file |
| | 413, file not processed | |
| SRC-12 | URL answers over 20 MB | remote file of 21 MB |
| | 413, download stops at 20 MB | |
| SRC-13 | More than 80 MP | PNG of 10 000 × 10 000 px, small file |
| | 422, image is never decoded | |
| SRC-14 | Unsupported type | text file, SVG, HEIC, MP4 |
| | 415 with the detected type | |
| SRC-15 | Broken file | truncated JPEG, broken PDF |
| | 422 | |
| SRC-16 | URL not reachable | unknown host |
| | 502 | |
| SRC-17 | URL answers with an error | remote 404 |
| | 502, message names the remote status | |
| SRC-18 | URL too slow | remote answers after 15 s |
| | 504 after the 10 s timeout | |
| SRC-19 | URL to a private address | `http://127.0.0.1/…`, `http://10.0.0.5/…`, redirect to a private address |
| | 400, nothing is fetched | |

## Formats

Accepted are JPEG, PNG, GIF, TIFF, AVIF, WebP and PDF. Files with several frames or
pages use the first one, as Python coloa did for PDF. The one exception is a WebP sent
to `/webp`, which is returned unchanged (see [WebP](./webp)).

| ID | Case | Request |
|---|---|---|
| SRC-40 | JPEG | photo.jpg |
| | 200, `image/webp` | |
| SRC-41 | PNG with transparency | photo.png with alpha |
| | 200, transparency kept | |
| SRC-42 | GIF | still GIF |
| | 200 | |
| SRC-43 | Animated GIF | GIF with 10 frames |
| | 200, a still image of the first frame | |
| SRC-44 | TIFF | photo.tiff |
| | 200 | |
| SRC-45 | Multi-page TIFF | TIFF with 3 pages |
| | 200, first page | |
| SRC-46 | AVIF | photo.avif |
| | 200 | |
| SRC-47 | WebP | photo.webp |
| | 200 | |
| SRC-48 | Animated WebP | WebP with 10 frames |
| | 200, a still image of the first frame | |
| SRC-49 | PDF | document.pdf |
| | 200, first page as image, details in [PDF](./pdf) | |