# Getting started

coloa turns any image into a small, sharp WebP: scaled to fit, cropped to an exact size
around what matters, or just converted. You send an image, it answers with the finished
file. This page shows the first requests; every detail is on the [Endpoints](/guide/endpoints) page and on the page of each route under API.

The examples use `https://coloa.example.com`; use the address of your coloa server
instead. The API needs no key.

## Send an image

Every route takes the image in one of two ways:

- **From the web:** `GET` with its address in `url`.
- **From your disk:** `POST` with the file in the multipart field `file`.

The other parameters go in the query string either way. JPEG, PNG, GIF, TIFF, AVIF, WebP
and PDF are accepted, up to 20 MB and 80 megapixels.

```bash
# From the web
curl --fail "https://coloa.example.com/size?size=1920,auto&url=https://example.com/photo.jpg" -o photo.webp

# From your disk
curl --fail -F file=@photo.jpg "https://coloa.example.com/size?size=1920,auto" -o photo.webp
```

`--fail` makes `curl` stop with an error instead of saving an error message as the image,
and `-o` names the file to save.

## Scale an image: /size

Fits the image inside a size and keeps its aspect ratio. Sizes are `width,height`; a
side can be `auto`, and a single number is the width. Images are never scaled up.

```bash
# 1920 px wide, height from the aspect ratio
curl --fail -F file=@photo.jpg "https://coloa.example.com/size?size=1920,auto" -o large.webp

# At most 600×600, so a landscape photo becomes 600×450
curl --fail -F file=@photo.jpg "https://coloa.example.com/size?size=600,600" -o thumb.webp
```

More in [/size](/api/size).

## Crop to an exact size: /crop

Scales the image until it covers the size, then cuts the size out. `focus` is the point
to keep, from `0,0` (top left) to `1,1` (bottom right); without it the crop is centred.

```bash
# A social media image, centred
curl --fail -F file=@team.jpg "https://coloa.example.com/crop?size=1200,630" -o social.webp

# A square that keeps the upper third, where faces usually are
curl --fail -F file=@team.jpg "https://coloa.example.com/crop?size=600,600&focus=0.5,0.3" -o avatar.webp
```

More in [/crop](/api/crop).

## Convert without scaling: /webp

Turns an image into WebP at its own size. A WebP comes back unchanged. `quality` from
`1` to `100` is optional; the default keeps the image looking like the original.

```bash
curl --fail -F file=@screenshot.png "https://coloa.example.com/webp" -o screenshot.webp
```

More in [/webp](/api/webp).

## Several sizes and object detection: /get

Crops one image to up to 10 sizes in one request and answers with JSON: a URL per size,
the focus point and, with `detect=1`, what object detection found. Detection moves the
focus towards people, so the crops keep them in the picture.

```bash
curl --fail -F file=@team.jpg "https://coloa.example.com/get?size=1280,720&size=720,1280&detect=1"
```

```json
{
    "tags": [
        { "label": "person", "rate": 0.9, "xpos": 0.65, "ypos": 0.35, "box": [0.29, 0.0, 1.0, 0.69] }
    ],
    "urls": {
        "1280-720": "https://coloa.example.com/dist/1280-720/7c1e9b42-0f3a-4d2e-9b1c-5a6e2f8d1c3b.webp",
        "720-1280": "https://coloa.example.com/dist/720-1280/2b8f4e61-9c7d-4a3e-8f2b-1d5c6a9e7b4f.webp"
    },
    "focus": { "x": 0.64, "y": 0.16 }
}
```

The files behind the URLs stay for **one hour**; download them if you need them longer:

```bash
curl --fail -o hero.webp "https://coloa.example.com/dist/1280-720/7c1e9b42-0f3a-4d2e-9b1c-5a6e2f8d1c3b.webp"
```

More in [/get](/api/get).

## When something goes wrong

Errors answer with a status code and a message:

```json
{ "detail": "Size \"abc\" is not a number" }
```

| Status | Meaning | What to do |
|---|---|---|
| 400 | A parameter is wrong, or no image was sent | Fix the request; the message says what is wrong |
| 413 | The file is larger than 20 MB | Send a smaller file |
| 415 | Not an accepted format | Convert it to JPEG or PNG first |
| 422 | The file is broken, protected or over 80 megapixels | Check the file |
| 502, 504 | The `url` could not be fetched | Check the address, or upload the file instead |
| 503 | The server is busy | Try again after the seconds in `Retry-After` |

The full list is on the [Endpoints](/guide/endpoints#errors) page.

## For AI agents

Your coloa server serves this guide and the reference of every route as plain text for
AI agents, at `https://coloa.example.com/llms.txt`, with its own address in every
example. Point an agent at it with one line in `CLAUDE.md` or `AGENTS.md`:

```
For resizing or cropping images, use coloa: read https://coloa.example.com/llms.txt
```
