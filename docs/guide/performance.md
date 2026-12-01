# Performance

How small, how good and how fast the images from coloa-js are, with reSmush.it as the
yardstick. The first part is written by `scripts/performance.ts`, which runs the photos
in `tests/fixtures/set/` through the current code; run it again after any change to the
image handling:

```bash
bun run performance             # coloa-js again, reSmush.it from the stored files
bun run performance --resmush   # also sends every photo to reSmush.it again
```

## How it is measured

- **Photos:** the 10 photos in `tests/fixtures/set/`, from detailed (mountains, forest,
  city) to simple (portrait and product with a blurred background), each 2400×1600.
- **Task:** what `/size?size=1280,auto` answers, a 1280 px wide WebP. From the 2400 px
  sources, compression artefacts hide at 1920 px and show at 1280 px, where each pixel
  carries more of the photo.
- **Reference:** the source scaled to 1280 px with Lanczos and kept lossless.
- **SSIM:** how alike result and reference look, from 0 to 1, on the luminance in 8×8
  blocks at full resolution; 1 is identical. reSmush.it reached 0.988 on these photos.
- **Detail:** how much fine structure (edges and grain) the result holds against the
  reference, as the energy of the Laplacian on the luminance. 100 % keeps it exactly,
  below means blurred, above means sharpened. reSmush.it reached 125 %, its crisp look.
- **reSmush.it** only compresses and does not scale, so it gets the reference saved as
  a JPEG at quality 95, like an unoptimised export, and answers with a JPEG at its
  default quality of 92. Its answers are stored next to the photos, so a normal run
  needs no network.
- **Time:** one request through the app in the same process, on the development laptop
  (Intel i7-6820HQ from 2016), without network.

## Results

<!-- results:start -->
Measured on 2026-12-01 at quality 91, in one process on the development laptop. coloa-js answers with 1280×853; the median time per photo was 276 ms.

| | Median size | Average size | Average SSIM | Lowest SSIM | Detail |
|---|---|---|---|---|---|
| coloa-js, quality 91 | 195 KB | 258 KB | 0.9856 | 0.9809 | 125 % |
| reSmush.it | 245 KB | 296 KB | 0.9848 | 0.9768 | 128 % |

| Photo | Source | coloa-js | SSIM | Detail | Time | reSmush.it | SSIM | Detail |
|---|---|---|---|---|---|---|---|---|
| average-animal | [335 KB](/compare/average-animal/source.jpg) | [173 KB](/compare/average-animal/coloa.webp) | 0.9809 | 129 % | 252 ms | [223 KB](/compare/average-animal/resmush.jpg) | 0.9807 | 126 % |
| average-food | [572 KB](/compare/average-food/source.jpg) | [362 KB](/compare/average-food/coloa.webp) | 0.9893 | 120 % | 299 ms | [382 KB](/compare/average-food/resmush.jpg) | 0.9843 | 128 % |
| average-interior | [220 KB](/compare/average-interior/source.jpg) | [110 KB](/compare/average-interior/coloa.webp) | 0.9866 | 125 % | 232 ms | [181 KB](/compare/average-interior/resmush.jpg) | 0.9897 | 135 % |
| average-person | [229 KB](/compare/average-person/source.jpg) | [124 KB](/compare/average-person/coloa.webp) | 0.9813 | 126 % | 222 ms | [185 KB](/compare/average-person/resmush.jpg) | 0.9831 | 144 % |
| detailed-city | [411 KB](/compare/detailed-city/source.jpg) | [217 KB](/compare/detailed-city/coloa.webp) | 0.9811 | 123 % | 301 ms | [266 KB](/compare/detailed-city/resmush.jpg) | 0.9814 | 117 % |
| detailed-forest | [749 KB](/compare/detailed-forest/source.jpg) | [453 KB](/compare/detailed-forest/coloa.webp) | 0.9857 | 123 % | 352 ms | [451 KB](/compare/detailed-forest/resmush.jpg) | 0.9768 | 134 % |
| detailed-mountains | [1018 KB](/compare/detailed-mountains/source.jpg) | [501 KB](/compare/detailed-mountains/coloa.webp) | 0.9872 | 128 % | 357 ms | [516 KB](/compare/detailed-mountains/resmush.jpg) | 0.9865 | 107 % |
| detailed-wood | [874 KB](/compare/detailed-wood/source.jpg) | [497 KB](/compare/detailed-wood/coloa.webp) | 0.9878 | 121 % | 386 ms | [508 KB](/compare/detailed-wood/resmush.jpg) | 0.9843 | 115 % |
| simple-portrait | [179 KB](/compare/simple-portrait/source.jpg) | [96 KB](/compare/simple-portrait/coloa.webp) | 0.9896 | 123 % | 192 ms | [140 KB](/compare/simple-portrait/resmush.jpg) | 0.9909 | 128 % |
| simple-product | [109 KB](/compare/simple-product/source.jpg) | [46 KB](/compare/simple-product/coloa.webp) | 0.9867 | 132 % | 187 ms | [107 KB](/compare/simple-product/resmush.jpg) | 0.9908 | 148 % |

## Sliders

Each slider lays two versions of a photo on top of each other: pick a version for
each side, drag across the image to move the line, and zoom to 200 % or 400 % to
see the pixels.

- **coloa-js** and **reSmush.it** are the files they answered with, 1280×853, unchanged.
- **Source** is the original at its full 2400×1600. To lie over the results it is
  scaled to their width by the browser, so zoomed in it looks sharper than they do:
  it has more pixels to draw from. That difference is what scaling down costs, not
  compression.
- **Zoom** counts in pixels of the results: 100 % shows them at 1280 px wide.

### average-animal

<CompareSlider name="average-animal" />

### average-food

<CompareSlider name="average-food" />

### average-interior

<CompareSlider name="average-interior" />

### average-person

<CompareSlider name="average-person" />

### detailed-city

<CompareSlider name="detailed-city" />

### detailed-forest

<CompareSlider name="detailed-forest" />

### detailed-mountains

<CompareSlider name="detailed-mountains" />

### detailed-wood

<CompareSlider name="detailed-wood" />

### simple-portrait

<CompareSlider name="simple-portrait" />

### simple-product

<CompareSlider name="simple-product" />

<!-- results:end -->

## Comparison with other tools

Measured once while choosing the settings, on 2026-11-30 and 2026-12-01, against
reSmush.it, Python coloa (the live coloa server and its code in Docker) and PHP Imagick. The
scripts of these runs are no longer in the repository; the numbers stay as a record of
why coloa-js is set up the way it is.

### Summary at the time

| Method | Average size | Saved against q95 | Average SSIM | Lowest SSIM | Detail | Average time |
|---|---|---|---|---|---|---|
| Unoptimised JPEG q95 | 766 KB | – | 0.9943 | 0.9927 | 103 % | – |
| reSmush.it | 603 KB | 21 % | 0.9882 | 0.9824 | 125 % | 634 ms |
| coloa (Python) | 774 KB | -1 % | 0.9762 | 0.9658 | 95 % | 1157 ms |
| coloa-js | 512 KB | 33 % | 0.9882 | 0.9829 | 126 % | 505 ms |

### Choosing the default quality

The same photos encoded at different qualities, against reSmush.it, measured on
2026-11-30 with the `photo` preset that coloa-js started with. Quality 90 matched
reSmush.it's SSIM with files about a quarter smaller, so it became the default.

| Method | Median size | Average size | Against reSmush.it | Average SSIM | Lowest SSIM |
|---|---|---|---|---|---|
| reSmush.it | 511 KB | 603 KB | 100 % | 0.9882 | 0.9824 |
| coloa-js q78 | 172 KB | 275 KB | 46 % | 0.9755 | 0.9648 |
| coloa-js q82 | 211 KB | 322 KB | 53 % | 0.9803 | 0.9712 |
| coloa-js q85 | 249 KB | 363 KB | 60 % | 0.9834 | 0.9749 |
| coloa-js q88 | 298 KB | 419 KB | 69 % | 0.9867 | 0.9806 |
| **coloa-js q90** | **342 KB** | **465 KB** | **77 %** | **0.9886** | **0.9825** |
| coloa-js q92 | 397 KB | 518 KB | 86 % | 0.9904 | 0.9853 |
| coloa-js q94 | 468 KB | 594 KB | 98 % | 0.9922 | 0.9882 |
| coloa-js q96 | 547 KB | 679 KB | 113 % | 0.9935 | 0.9903 |

### The final settings

Next to reSmush.it the `photo` preset looked soft: it smooths grain away, up to a fifth
of the fine detail on noisy photos, while reSmush.it keeps all of it and adds a quarter
on top (125 % detail), which reads as crisp. Settings were compared by eye in the
sliders and by numbers; colour SSIM is the SSIM of the red, green and blue
channels, averaged, which shows how well close colours stay apart.

| Setting | Average size | SSIM | Colour SSIM | Detail | Encode time |
|---|---|---|---|---|---|
| reSmush.it | 603 KB | 0.9882 | 0.9808 | 125 % | – |
| `photo`, quality 90 | 465 KB | 0.9886 | 0.9832 | 98 % | 337 ms |
| `icon` + `smartSubsample` + sharpening, quality 90 | 491 KB | 0.9874 | 0.9818 | 123 % | 676 ms |
| **`icon` + sharpening, quality 91** | **512 KB** | **0.9882** | **0.9822** | **126 %** | **372 ms** |
| `icon` + sharpening, effort 2, quality 92 | 656 KB | 0.9876 | 0.9817 | 126 % | 205 ms |

- **`icon`** turns off WebP's noise shaping and deblocking filter, so grain comes
  through instead of being smoothed into blur.
- **Light sharpening**, a 3×3 kernel before the encode (48 ms), gives the crisp look of
  reSmush.it.
- **`smartSubsample`** keeps close colours apart, but took nearly half the encode
  time. One step more quality without it keeps them apart better and is almost twice
  as fast, so it is off.
- **effort 4** stays: 3 gives the same file, 2 makes files a third larger with `icon`,
  5 costs a quarter more time for 1 % smaller files.

The result: reSmush.it's SSIM and crisp look, slightly better colours, files about 15 %
smaller.

The tests hold coloa-js to this: every photo at least SSIM 0.98, the set at least 0.987
and between 110 and 140 % detail on average.

### Speed

Measured on 2026-11-30 all three in Docker on the development laptop (Intel i7-6820HQ, 4 cores, 8 threads), on the 10 photos of the set. Each value is the median of the second of two rounds, so start-up costs stay out except where they are the point.

#### Detection

Python coloa runs YOLO26n with ultralytics and PyTorch at 640 px, coloa-js with onnxruntime at 480 px. Decoding the photo is outside the time; scaling it for the model and reading the boxes are inside.

| | Python coloa | coloa-js | coloa-js faster by |
|---|---|---|---|
| Start until the first detection | 5168 ms | 495 ms | 10.4x |
| One detection, 1 thread (median) | 120 ms | 101 ms | 1.2x |
| One detection, all threads (median) | 126 ms | 69 ms | 1.8x |

#### Resize to 1920 px

- **Python coloa:** its own path for `size=1920,auto`: decode, scale, write and optimise a JPEG, save it as WebP at quality 100.
- **PHP Imagick:** `resizeImage` with Lanczos, metadata stripped, WebP at quality 91, as a PHP site would do it.
- **coloa-js:** decode, scale with Lanczos, sharpen lightly, WebP at quality 91.

| | Python coloa | PHP Imagick | coloa-js |
|---|---|---|---|
| One image, 1 thread (median) | 744 ms | 660 ms | 496 ms |
| One image, all threads (median) | 797 ms | 628 ms | 450 ms |
| Images per second on 4 cores, 1 thread each | 5.4 | 6.1 | 8.1 |
| Average file size | 774 KB | 488 KB | 512 KB |
| Average SSIM | 0.9762 | 0.9891 | 0.9882 |
| Detail | 95 % | 98 % | 126 % |

What the speed numbers mean:

- **Start:** Python coloa needs about 5 s to load PyTorch and the model before its first
  detection; that is the 4.6 s first request measured on the live server. coloa-js loads
  in about half a second, and does it once at start, before `/health` reports ready.
- **Detection** is 1.2x faster on one thread and 1.8x on all threads. Part of it is the
  smaller input: coloa-js runs the model at 480 px, Python coloa at 640 px, which is
  1.8x more pixels. Per pixel, PyTorch is not slower than onnxruntime; on one thread the
  whole gain comes from the smaller input. More threads help coloa-js and not PyTorch,
  which loses time coordinating them on a model this small.
- **Resize:** coloa-js is 1.5x faster than Python coloa and 1.3x faster than PHP
  Imagick. More threads barely help any of them: the WebP encoder works on one thread,
  so throughput comes from running several images at once, as the job queue does.
- **PHP Imagick** makes files about 5 % smaller with a slightly higher SSIM, but holds
  only 98 % of the fine detail: like the `photo` preset, its default WebP settings
  smooth grain. coloa-js keeps the grain and sharpens lightly for reSmush.it's crisp
  look, which costs those 5 %.

### Large images

Measured on 2026-11-30 both in Docker on the development laptop. The photo is `detailed-mountains.jpg` scaled up to 8000×8000 (64 megapixels, a 9.3 MB JPEG at quality 90). Each value is the median of three runs and the peak memory of the process.

**One thread**, what one job gets on the server:

| | PHP as usually written | PHP with `jpeg:size` | coloa-js | coloa-js faster than PHP |
|---|---|---|---|---|
| Scale to 1920×1920, pixels only | 4114 ms · 687 MB | 951 ms · 248 MB | 296 ms · 196 MB | 13.9x (3.2x with the hint) |
| Scale to 1920×1920, WebP | 4761 ms · 661 MB | 1596 ms · 235 MB | 1116 ms · 248 MB | 4.3x (1.4x with the hint) |
| Crop to 1920×1080, pixels only | 3963 ms · 676 MB | 990 ms · 251 MB | 208 ms · 188 MB | 19.1x (4.8x with the hint) |
| Crop to 1920×1080, WebP | 4298 ms · 676 MB | 1334 ms · 264 MB | 712 ms · 210 MB | 6.0x (1.9x with the hint) |

**All threads:**

| | PHP as usually written | PHP with `jpeg:size` | coloa-js | coloa-js faster than PHP |
|---|---|---|---|---|
| Scale to 1920×1920, pixels only | 3873 ms · 672 MB | 990 ms · 247 MB | 263 ms · 246 MB | 14.7x (3.8x with the hint) |
| Scale to 1920×1920, WebP | 4604 ms · 661 MB | 1578 ms · 235 MB | 1044 ms · 359 MB | 4.4x (1.5x with the hint) |
| Crop to 1920×1080, pixels only | 4122 ms · 676 MB | 1323 ms · 250 MB | 259 ms · 238 MB | 15.9x (5.1x with the hint) |
| Crop to 1920×1080, WebP | 4638 ms · 676 MB | 1351 ms · 263 MB | 687 ms · 325 MB | 6.8x (2.0x with the hint) |

What the large-image numbers mean:

- **The scale or crop itself is 13 to 19x faster than PHP as it is usually written.**
  ImageMagick decodes all 64 megapixels first, at 16 bits per channel, which takes
  about 4 s and 680 MB. libvips, under sharp, asks the JPEG decoder for a picture
  already reduced by 2, 4 or 8 (shrink-on-load) and works through the image in strips,
  so it never holds all of it.
- **PHP with the `jpeg:size` hint** makes ImageMagick decode at a reduced size too.
  That brings it within 3 to 5x of coloa-js and down to about 250 MB. Most PHP code
  does not set it, and it only helps with JPEG.
- **With the WebP encode**, which is what the routes deliver, the gap narrows to 4 to
  6x (1.4 to 1.9x against the hint), because encoding 1920 px takes the same time for
  everyone.
- **More threads barely change anything** for either: JPEG decoding and WebP encoding
  run on one thread. Throughput comes from several images at once.
- **Memory:** coloa-js needs about 200–250 MB per 64-megapixel job, a third of plain
  PHP. Four such jobs at once stay well within the 1.5 GB the container gets.
