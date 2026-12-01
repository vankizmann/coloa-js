# get

Crops one image to several sizes in one request and answers with JSON: the URL of each
result, the focus point used and, with `detect=1`, what object detection found.

```
GET  /get?url=<address>&size=<w,h>&size=<w,h>&focus=<x,y>&detect=1
POST /get?size=<w,h>&size=<w,h>&focus=<x,y>&detect=1    multipart field "file"
```

## Parameters

| Parameter | Required | Value |
|---|---|---|
| `url` | for `GET` | Address of the image, see [Sending an image](/guide/endpoints#sending-an-image) |
| `file` | for `POST` | The image as multipart field |
| `size` | yes | One or more sizes, repeated: `size=1280,720&size=720,1280`. Up to 10. Each is cut like [`/crop`](/api/crop); a size with an `auto` side is scaled like [`/size`](/api/size). |
| `focus` | no | `x,y` from `0` to `1`, the point every crop keeps. Wins over `detect`. |
| `detect` | no | `1` lets object detection find people and objects and set the focus. `true` works too. |

## Answer

`200` with JSON:

```json
{
    "tags": [
        { "label": "person", "rate": 0.9029, "xpos": 0.6458, "ypos": 0.3458, "box": [0.2921, 0.0007, 0.9995, 0.6909] }
    ],
    "urls": {
        "1280-720": "https://coloa.example.com/dist/1280-720/7c1e9b42-0f3a-4d2e-9b1c-5a6e2f8d1c3b.webp",
        "720-1280": "https://coloa.example.com/dist/720-1280/2b8f4e61-9c7d-4a3e-8f2b-1d5c6a9e7b4f.webp"
    },
    "focus": { "x": 0.64, "y": 0.16 }
}
```

| Field | Value |
|---|---|
| `urls` | One URL per size. The key is the size as `width-height`, `auto` for an auto side, such as `1280-720` or `600-auto`. |
| `focus` | The focus point every crop used, `x` and `y` from `0` to `1`. |
| `tags` | Only with `detect=1`: everything found, best first. Empty when nothing was found. |
| `tags[].label` | What was found, one of the 80 COCO classes, such as `person`, `dog`, `car`. |
| `tags[].rate` | How sure the detection is, from `0.5` to `1`; weaker matches are left out. |
| `tags[].box` | The box around it as `[xmin, ymin, xmax, ymax]`, from `0` to `1` of the image. |
| `tags[].xpos`, `tags[].ypos` | The centre of the box. |

Errors as in [Errors](/guide/endpoints#errors); a missing `size`, more than 10 sizes or one invalid
size answers 400, and then no file is written.

## How the focus is chosen

1. A `focus` parameter is used as it is. With `detect=1` the `tags` still come back.
2. Otherwise, with `detect=1`, every object found pulls the focus towards itself from
   the centre: a person strongly, anything else only slightly. For a person the point
   moves up towards the head, so crops keep faces. This is the weighting Python coloa
   used.
3. Otherwise the focus is the centre, `0.5, 0.5`.

Detection runs once per request, for all sizes. If the model is not available on the
server, the focus falls back to the centre and `tags` is empty.

## Results

The URLs point to `/dist/<size>/<name>.webp` on the server:

- Each request gets new names, even for the same image and sizes, so a URL handed out
  once never shows another image later.
- The files stay for **one hour**; after that the URL answers 404. Download or copy
  them if you need them longer.

## Example

```bash
curl --fail -F file=@team.jpg "https://coloa.example.com/get?size=1280,720&size=720,1280&detect=1"
```

The cases this route has to meet are in the [Get spec](/development/tests/get).