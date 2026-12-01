# size

Scales an image to fit inside a size, keeping its aspect ratio, and answers with the
WebP. It never crops and never scales up.

```
GET  /size?url=<address>&size=<width,height>
POST /size?size=<width,height>    multipart field "file"
```

## Parameters

| Parameter | Required | Value |
|---|---|---|
| `url` | for `GET` | Address of the image, see [Sending an image](/guide/endpoints#sending-an-image) |
| `file` | for `POST` | The image as multipart field |
| `size` | no | `width,height`, either side `auto`; a single number is the width. Without it the image keeps its size and is only compressed. See [Sizes](/guide/endpoints#sizes-and-focus). |

With both sides given, the image fits inside the box: `size=600,600` on a 4000×3000
photo gives 600×450.

## Answer

`200` with `Content-Type: image/webp`. Errors as in [Errors](/guide/endpoints#errors).

| Source | `size` | Result |
|---|---|---|
| 4000×3000 | `600,auto` | 600×450 |
| 4000×3000 | `auto,600` | 800×600 |
| 3000×4000 | `600` | 600×800 |
| 4000×3000 | `600,600` | 600×450 |
| 4000×3000 | – | 4000×3000, compressed only |
| 800×600 | `1920,auto` | 800×600, not scaled up |

A PNG with transparency stays transparent.

## Examples

```bash
# A local file, 1920 px wide
curl --fail -F file=@photo.jpg "https://coloa.example.com/size?size=1920,auto" -o photo.webp

# An image from the web, at most 600×600
curl --fail "https://coloa.example.com/size?size=600,600&url=https://example.com/photo.jpg" -o thumb.webp
```

The cases this route has to meet are in the [Size spec](/development/tests/size).