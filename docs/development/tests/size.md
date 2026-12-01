# Size

`/size` scales an image to fit a size while keeping its aspect ratio, and returns the
image as WebP. It never crops and never scales up. Getting the image (upload or URL)
is covered by [Source](./source).

```
GET  /size?url=…&size=600,auto
POST /size   file=…  size=600,auto
```

`size` is `width,height`; either side can be `auto` or left out. A single number
is the width, as in Python coloa.

## Input

| ID | Case | Request |
|---|---|---|
| SIZE-01 | Width only | 4000×3000 source, `size=600,auto` |
| | 200, `image/webp`, 600×450 | |
| SIZE-02 | Height only | 4000×3000 source, `size=auto,600` |
| | 800×600 | |
| SIZE-03 | Width given, height left out | `size=600` on 3000×4000 source |
| | same as `size=600,auto`: 600×800 | |
| SIZE-04 | Both sides, fit inside | 4000×3000 source, `size=600,600` |
| | 600×450, aspect ratio kept, no crop | |
| SIZE-05 | Colon as separator | `size=600:auto` |
| | same as SIZE-01 | |
| SIZE-06 | No size | 4000×3000 source, no `size` |
| | 4000×3000, only compressed | |
| SIZE-07 | Never scales up | 800×600 source, `size=1920,auto` |
| | 800×600 | |
| SIZE-08 | Transparency kept | PNG with alpha, `size=600,auto` |
| | WebP with alpha channel, transparent pixels stay transparent | |
| SIZE-09 | Same request twice | SIZE-01 sent twice, then the source changed and sent again |
| | every answer is processed anew, nothing is written to disk; the third answer shows the changed source | |

## Errors

| ID | Case | Request |
|---|---|---|
| SIZE-10 | Not a number | `size=abc,auto` |
| | 400 with error message | |
| SIZE-11 | Zero or negative | `size=0,auto`, `size=-5,auto` |
| | 400 | |
| SIZE-12 | Above the output limit | `size=10000,auto` |
| | 400, largest side is 8192 | |
| SIZE-13 | Too many values | `size=600,400,200` |
| | 400 | |

## Quality

Every image is encoded once with the same fixed settings. File size is a target the
default quality is tuned to, not a limit, so single images are not checked against a
size; only the median over the photo set is. Similarity is measured as SSIM at full
resolution against the same image scaled with the same filter and not compressed.
The quality bar is reSmush.it: on the photo set it averages an SSIM of 0.988, with
0.982 for its weakest photo, and holds 125 % of the original's fine detail, which gives
it a crisp look (see [Performance](/guide/performance)). coloa-js sharpens lightly for
the same look, which moves it a little away from the original, so its SSIM bar on the
set is 0.987. Detail is the energy of the Laplacian on the luminance against the
reference.

| ID | Case | Request |
|---|---|---|
| SIZE-20 | Photos look like the source | every photo in the set, `size=1920,auto` |
| | SSIM ≥ 0.98 for each; over the set SSIM ≥ 0.987 and detail between 110 and 140 % on average, as good and as crisp as reSmush.it | |
| SIZE-21 | Size target on average | every photo in the set, `size=1920,auto` |
| | median within the target of 300 KB ± 200 KB, so between 100 and 500 KB | |
| SIZE-22 | Detail decides the size | detailed photo and simple photo, `size=1920,auto` |
| | detailed file is larger than simple file | |
| SIZE-23 | Same settings for every image | default request |
| | encoded once, at the default quality, no second encode | |
| SIZE-24 | Screenshot stays readable | UI screenshot, `size=1920,auto` |
| | SSIM ≥ 0.98, text edges stay sharp | |

The test prints size and SSIM per image, so the default quality can be tuned from the
same run.