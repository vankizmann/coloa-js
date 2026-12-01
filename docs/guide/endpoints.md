# Endpoints

coloa-js resizes, crops and converts images to WebP. It keeps the routes, parameters
and answers of Python coloa, so existing clients work without changes; what differs is
listed under [Compatibility](#compatibility).

| Route | Does | Answers with |
|---|---|---|
| [`/size`](/api/size) | Scales to fit a size, keeps the aspect ratio | the WebP |
| [`/crop`](/api/crop) | Scales and crops to an exact size around a focus point | the WebP |
| [`/webp`](/api/webp) | Converts at the original size | the WebP |
| [`/get`](/api/get) | Crops to several sizes at once, optionally with object detection | JSON with URLs |
| [`/dist/…`](/api/get#results) | Serves the files `/get` made, for one hour | the WebP |
| [`/health`](/api/health) | Tells whether the server takes requests | JSON |
| [`/llms.txt`](/api/usage) | Explains how to use the server to AI agents | Markdown |

The examples use `https://coloa.example.com`; use the address of your coloa server
instead. The API needs no key.

## Sending an image

Every image route takes the image in one of two ways, with the same other parameters:

| Method | Image | Other parameters |
|---|---|---|
| `GET` | its address in `url` | query string |
| `POST` | the file as the multipart field `file` | query string |

```bash
curl "https://coloa.example.com/size?size=1920,auto&url=https://example.com/photo.jpg" -o photo.webp
curl -F file=@photo.jpg "https://coloa.example.com/size?size=1920,auto" -o photo.webp
```

- **Accepted formats:** JPEG, PNG, GIF, TIFF, AVIF, WebP and PDF. The type is read from
  the file's bytes, never from its name or headers.
- **Animations and pages:** animated GIF and WebP, multi-page TIFF and PDF use their
  first frame or page. A PDF page is rendered at 300 DPI on white.
- **Orientation:** a photo with EXIF orientation is turned upright first.
- **Metadata:** EXIF, GPS and other metadata are removed from the result.
- **Every request is processed anew.** The server cannot tell whether an image behind a
  URL has changed, so it never answers from earlier work.

### Limits

| Limit | Value | Answer when exceeded |
|---|---|---|
| File size | 20 MB | 413 |
| Pixels | 80 megapixels, checked before decoding | 422 |
| Output side | 8192 px | 400 |
| Sizes per `/get` request | 10 | 400 |
| Answer time of a `url` | 10 s | 504 |
| Redirects of a `url` | 5 | 502 |

A `url` must use `http` or `https` and must not point to a private address, such as
`localhost`, `10.0.0.0/8` or `192.168.0.0/16`, also not through a redirect. Such a
request answers 400 and nothing is fetched.

## Sizes and focus

**`size`** is `width,height` in pixels; `:` works as a separator too. Either side can be
`auto` or left out. A single number is the width.

| `size` | Means |
|---|---|
| `1920,1080` | 1920 wide and 1080 high |
| `1920,auto`, `1920:auto`, `1920` | 1920 wide, height from the aspect ratio |
| `auto,600` | 600 high, width from the aspect ratio |

Results are never scaled up: a source smaller than the size keeps its pixels.

**`focus`** is `x,y` from `0` to `1`, where `0,0` is the top left corner and `1,1` the
bottom right. It decides where `/crop` and `/get` cut. Either value can be `auto`, which
means the centre. Values are rounded to two decimals.

## Output

The image routes answer with `Content-Type: image/webp`. Every image is encoded once
with the same settings: WebP at quality 91, the `icon` preset, which keeps grain instead
of smoothing it, and a light sharpening. On the photo set that is as good as reSmush.it
with files about 15 % smaller; see [Performance](/guide/performance).

## Errors

Errors answer with JSON in the shape Python coloa used:

```json
{ "detail": "Size \"abc\" is not a number" }
```

| Status | When |
|---|---|
| 400 | A parameter is wrong, neither `file` nor `url` was sent, or the `url` is invalid or private |
| 404 | The route does not exist, or a `/dist/…` result has expired |
| 413 | The file or the download is larger than 20 MB |
| 415 | The file is not one of the accepted formats; the message names the detected type |
| 422 | The file is broken, a PDF is password protected or empty, or the image is over 80 megapixels |
| 502 | The `url` cannot be reached, answers with an error, or redirects too often |
| 503 | The server is busy; try again after the seconds in `Retry-After` |
| 504 | The `url` did not answer within 10 s |

Parameters are checked before the image is read, so a wrong `size` answers 400 without
a download.

## Load

The server runs 4 image jobs at the same time and lets up to 30 more wait in order.
Beyond that it answers 503 with `Retry-After: 2`, so a client or load balancer can try
again or elsewhere. Downloads from `url` happen before a request joins the queue, and
`/health` and `/llms.txt` never wait in it.

## Compatibility

What changed against Python coloa; everything else answers as before.

| | Python coloa | coloa-js |
|---|---|---|
| Errors | always 500 | the status that names the problem, see [Errors](#errors) |
| `/webp` without `quality` | quality 100 | quality 91 |
| `/webp` with a WebP source | encoded again, often larger | returned unchanged |
| `/get` `yolo` | URL of a preview image with boxes | removed; draw `tags[].box` instead |
| `/get` `tags[].box` | – | the box as `[xmin, ymin, xmax, ymax]` |
| `/get` `tags[].xpos`, `ypos` | `(xmin + ymin) / 2`, `(xmax + ymax) / 2`, a bug | the centre of the box |
| GIF, TIFF | 500 | accepted |
| `/docs` | Swagger page of FastAPI | removed; `/llms.txt` explains the API |

The full list is in the [changelog](/changelog/1.0.0).