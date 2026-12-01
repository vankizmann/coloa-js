# Crop

`/crop` scales and crops an image to an exact size around a focus point, and returns
the image as WebP. Getting the image (upload or URL) is covered by [Source](./source);
compression follows the same rules as [Size](./size#quality).

```
GET  /crop?url=…&size=600,600&focus=0.75,0.25
POST /crop   file=…  size=600,600  focus=0.75,0.25
```

`focus` is `x,y` from `0` (left, top) to `1` (right, bottom). Without it the crop is
centred.

## Input

| ID | Case | Request |
|---|---|---|
| CROP-01 | Exact size | 4000×3000 source, `size=600,600` |
| | 200, `image/webp`, exactly 600×600 | |
| CROP-02 | Centred without focus | test grid image, `size=600,600` |
| | crop centre matches source centre (±1 px after scaling) | |
| CROP-03 | Focus top right | test grid, `size=600,600`, `focus=1,0` |
| | crop touches the top and right source edges | |
| CROP-04 | Focus bottom left | test grid, `size=600,600`, `focus=0,1` |
| | crop touches the bottom and left source edges | |
| CROP-05 | Focus in between | test grid, `size=600,600`, `focus=0.75,0.25` |
| | focus point lies at the same relative position as in the source, or as close as the edges allow | |
| CROP-06 | One side auto | `size=600,auto` |
| | same result as `/size` with the same parameters | |
| CROP-07 | Landscape to portrait | 4000×3000 source, `size=720,1280` |
| | exactly 720×1280 | |
| CROP-08 | Source smaller than target | 800×600 source, `size=1920,1080` |
| | no upscaling: 800×450, the largest crop of 16:9 the source allows | |
| CROP-09 | Focus axis auto | `focus=auto,0.2` |
| | x centred, y at 0.2 | |

## Errors

| ID | Case | Request |
|---|---|---|
| CROP-10 | Missing size | no `size` |
| | 200, original size, only compressed, as in Python coloa | |
| CROP-11 | Focus out of range | `focus=1.5,0.5`, `focus=-0.1,0.5` |
| | 400 | |
| CROP-12 | Focus not a number | `focus=abc,0.5` |
| | 400 | |
| CROP-13 | Invalid size | `size=0,600`, `size=abc,600` |
| | 400, same rules as SIZE-10 to SIZE-13 | |

## Quality

| ID | Case | Request |
|---|---|---|
| CROP-20 | Photos look like the source | every photo in the set, `size=1920,1080` |
| | SSIM ≥ 0.98 for each; over the set SSIM ≥ 0.987 and detail between 110 and 140 % on average, as in SIZE-20 | |
| CROP-21 | Size target on average | every photo in the set, `size=1920,1080` |
| | median within the target of 300 KB ± 200 KB, so between 100 and 500 KB | |