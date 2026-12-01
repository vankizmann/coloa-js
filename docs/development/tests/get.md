# Get

`/get` crops one image to several sizes in one request and returns JSON with the URLs
of the results and the focus point used. With `detect=1` YOLO finds objects and picks
the focus point. Getting the image (upload or URL) is covered by [Source](./source);
each size follows the rules of [Crop](./crop).

```
GET  /get?url=…&size=1280,720&size=720,1280&focus=0.75,0.25&detect=1
POST /get   file=…  size=1280,720  size=720,1280  detect=1
```

```json
{
    "urls": {
        "1280-720": "https://…/1280-720.webp",
        "720-1280": "https://…/720-1280.webp"
    },
    "focus": { "x": 0.75, "y": 0.25 },
    "tags": [
        { "label": "person", "rate": 0.91, "xpos": 0.2, "ypos": 0.8, "box": [0.1, 0.55, 0.3, 1.0] }
    ]
}
```

Each tag carries its `box` as `[xmin, ymin, xmax, ymax]`, from `0` to `1` like `focus`,
so a client can draw the boxes over the image itself.

::: warning Changed from Python coloa
Python also returned `yolo`, the URL of a preview image with the boxes drawn in. It
cost a whole extra image per detection, up to several hundred milliseconds for large
sources, and is gone. `box` in each tag replaces it.
:::

The focus point is calculated as in Python coloa: each detected object pulls the focus
towards itself, a person with weight 1.9 and anything else with 0.1, and for a person
the point moves up towards the head.

::: warning Fixed from Python coloa
Python returned `xpos` as `(xmin + ymin) / 2` and `ypos` as `(xmax + ymax) / 2`, which
are not positions in the image. coloa-js returns the centre of the box. The focus point
was not affected.
:::

## Input

| ID | Case | Request |
|---|---|---|
| GET-01 | Several sizes | `size=1280,720&size=720,1280` |
| | 200, JSON, `urls` has the keys `1280-720` and `720-1280` | |
| GET-02 | URLs can be fetched | URLs from GET-01 |
| | each answers 200, `image/webp`, with the exact size of its key | |
| GET-03 | URLs use `APP_URL` | `APP_URL=https://img.example.com` |
| | every URL starts with `https://img.example.com/` | |
| GET-04 | Focus given | `focus=0.75,0.25` |
| | `focus` is `{ "x": 0.75, "y": 0.25 }`, crops follow CROP-05 | |
| GET-05 | No focus, no detect | no `focus`, no `detect` |
| | `focus` is `{ "x": 0.5, "y": 0.5 }`, no `tags` | |
| GET-06 | Detection | photo with one person on the left, `detect=1` |
| | `tags` contains `person`, its `box` encloses the person, `xpos` and `ypos` are the centre of that box, `focus` lies on the upper part of the person, no `yolo` field | |
| GET-07 | Given focus wins over detection | `detect=1&focus=0.9,0.9` |
| | `focus` is `{ "x": 0.9, "y": 0.9 }`, `tags` still returned | |
| GET-08 | Nothing detected | plain gradient, `detect=1` |
| | `tags` is empty, `focus` is `{ "x": 0.5, "y": 0.5 }` | |
| GET-09 | Same request twice | GET-01 sent twice |
| | both answers are processed anew and carry different URLs; the URLs of the first answer still show their images | |

## Errors

| ID | Case | Request |
|---|---|---|
| GET-10 | No size | no `size` |
| | 400 with error message | |
| GET-11 | Too many sizes | 11 `size` values |
| | 400, maximum is 10 | |
| GET-12 | One invalid size | `size=1280,720&size=abc,720` |
| | 400, no image is written | |
| GET-13 | Model not available | weights file missing, `detect=1` |
| | 200, `focus` falls back to centre, `tags` empty, warning in the log | |
| GET-14 | Result URL expired | URL from GET-01 after cleanup |
| | 404 | |

## Performance

| ID | Case | Request |
|---|---|---|
| GET-30 | Detection time | 1920×1080 photo, `detect=1`, model warmed up |
| | detection itself ≤ 150 ms on one thread | |
| GET-31 | One detection per request | `detect=1` with 10 sizes |
| | the model runs once, not once per size | |