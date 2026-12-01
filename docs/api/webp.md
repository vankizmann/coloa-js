# webp

Converts an image to WebP at its original size. A source that already is WebP comes
back unchanged.

```
GET  /webp?url=<address>&quality=<1-100>
POST /webp?quality=<1-100>    multipart field "file"
```

## Parameters

| Parameter | Required | Value |
|---|---|---|
| `url` | for `GET` | Address of the image, see [Sending an image](/guide/endpoints#sending-an-image) |
| `file` | for `POST` | The image as multipart field |
| `quality` | no | Whole number from `1` to `100`. Without it the server's default is used, 91, which keeps the image looking like the original. |

## Answer

`200` with `Content-Type: image/webp`, at the size of the source. Errors as in
[Errors](/guide/endpoints#errors); a `quality` outside `1` to `100` answers 400.

- **A WebP source** is returned byte for byte as it was sent, whatever `quality` says:
  it needs no conversion, and encoding it again would only lose quality. An animated
  WebP stays animated.
- **Other sources** are encoded once, with the same settings as the other routes and
  the given or default quality. Animated GIFs become a still of their first frame.

Python coloa used quality 100 without `quality`, which often made the WebP larger than
the source.

## Examples

```bash
# A PNG to WebP at the default quality
curl --fail -F file=@screenshot.png "https://coloa.example.com/webp" -o screenshot.webp

# A JPEG from the web at quality 80
curl --fail "https://coloa.example.com/webp?quality=80&url=https://example.com/photo.jpg" -o photo.webp
```

The cases this route has to meet are in the [WebP spec](/development/tests/webp).