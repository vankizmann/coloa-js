# crop

Scales and crops an image to exactly the given size, around a focus point, and answers
with the WebP.

```
GET  /crop?url=<address>&size=<width,height>&focus=<x,y>
POST /crop?size=<width,height>&focus=<x,y>    multipart field "file"
```

## Parameters

| Parameter | Required | Value |
|---|---|---|
| `url` | for `GET` | Address of the image, see [Sending an image](/guide/endpoints#sending-an-image) |
| `file` | for `POST` | The image as multipart field |
| `size` | no | `width,height`, the exact size of the result. With an `auto` side it works like [`/size`](/api/size); without `size` the image keeps its size, as in Python coloa. |
| `focus` | no | `x,y` from `0` to `1`, the point to keep in the crop; `auto` for an axis means its centre. Without it the crop is centred. See [Focus](/guide/endpoints#sizes-and-focus). |

## How the crop is chosen

The image is scaled until it covers the size, then the size is cut out so that the
focus point sits as close to the middle as the edges allow. `focus=1,0` therefore cuts
from the top right corner, `focus=0.5,0.5` from the middle.

When the source is smaller than the size, nothing is scaled up: the result is the
largest piece of the size's aspect ratio the source holds. `size=1920,1080` on an
800×600 image gives 800×450.

To let object detection choose the focus, use [`/get`](/api/get) with `detect=1`.

## Answer

`200` with `Content-Type: image/webp`, exactly the requested size. Errors as in
[Errors](/guide/endpoints#errors); `focus` outside `0` to `1` or not a number answers 400.

## Examples

```bash
# A social media image from a local file, centred
curl --fail -F file=@team.jpg "https://coloa.example.com/crop?size=1200,630" -o social.webp

# A square thumbnail that keeps the top right of the photo
curl --fail "https://coloa.example.com/crop?size=600,600&focus=1,0&url=https://example.com/photo.jpg" -o thumb.webp
```

The cases this route has to meet are in the [Crop spec](/development/tests/crop).