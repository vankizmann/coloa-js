# WebP

`/webp` converts an image to WebP at its original size. Getting the image (upload or
URL) is covered by [Source](./source).

```
GET  /webp?url=…&quality=80
POST /webp   file=…  quality=80
```

::: warning Change from Python coloa
Without `quality`, Python coloa used quality 100, which gives large files. coloa-js
uses the same fixed default quality as [Size](./size#quality). A given `quality` is
used as is.
:::

A source that already is WebP is returned unchanged: `/webp` only converts, and a WebP
needs no conversion. This holds only for `/webp`; `/size`, `/crop` and `/get` encode
WebP sources like any other.

## Input

| ID | Case | Request |
|---|---|---|
| WEBP-01 | Default quality | photo.jpg 4000×3000, no `quality` |
| | 200, `image/webp`, 4000×3000, encoded at the default quality | |
| WEBP-02 | Given quality | `quality=80` |
| | encoded at quality 80 | |
| WEBP-03 | Higher quality gives a larger file | same image at `quality=60` and `quality=90` |
| | file at 90 is larger than at 60 | |
| WEBP-04 | Transparency kept | PNG with alpha |
| | WebP with alpha, transparent pixels stay transparent | |
| WEBP-05 | WebP input is returned as is | photo.webp, with and without `quality` |
| | 200, `image/webp`, the original bytes unchanged, no encode | |
| WEBP-06 | Animated WebP is returned as is | WebP with 10 frames |
| | the original bytes, animation kept | |

## Errors

| ID | Case | Request |
|---|---|---|
| WEBP-10 | Quality not a number | `quality=abc` |
| | 400 with error message | |
| WEBP-11 | Quality out of range | `quality=0`, `quality=101` |
| | 400, range is 1–100 | |

## Quality

| ID | Case | Request |
|---|---|---|
| WEBP-20 | Default quality looks like the source | detailed photo, no `quality` |
| | SSIM ≥ 0.98 against the source | |
| WEBP-21 | Default quality is smaller than quality 100 | same photo, no `quality` and `quality=100` |
| | default file is at most two thirds the size | |