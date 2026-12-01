# Comparison

How fast Python coloa and coloa-js answer on their live servers, with large photos and
object detection. The numbers on the development laptop are in
[Performance](/guide/performance).

Measured on 2026-12-01 against the live coloa server and coloa-js server over the
internet, from the development laptop. The servers differ a lot in size:

| | coloa server | coloa-js server |
|---|---|---|
| CPU cores | 16 | 2 |
| Memory | 16 GB | 2 GB |

## How it is measured

Every request uploads the photo as `POST` with `file`, one after the other. Each value
is the median of 5 requests in seconds, including the upload, which is the same for both.
The 2400 px photo is `average-person.jpg`; the 5000 px photos are picsum ids 1011 and
1067 at 5000×3333 (16.7 megapixels); the 8000 px photo is the 5000 px person scaled up
to 8000×5333 (42.7 megapixels, 4.2 MB).

## Results

| Route | 2400×1600 | 5000×3333 person | 5000×3333 city | 8000×5333 |
|---|---|---|---|---|
| `/size?size=1920,auto` | 0.80 → **0.67** | 1.30 → **0.75** | 1.91 → **1.38** | 3.31 → **2.52** |
| `/crop?size=1280,720` | 0.55 → **0.36** | 1.02 → **0.60** | 1.47 → **1.19** | 2.91 → **2.59** |
| `/webp` | 0.80 → **0.77** | 2.60 → **2.49** | 3.60 → **3.58** | **7.45** → 8.40 |
| `/get`, 2 sizes | 0.70 → **0.50** | 1.31 → **0.89** | **1.51** → 1.80 | **3.22** → 3.86 |
| `/get`, 2 sizes, `detect=1` | 1.14 → **0.60** | 1.90 → **0.91** | 2.60 → **1.76** | **4.03** → 4.82 |

Python coloa first, coloa-js second; the faster one is bold.

## What the numbers mean

- **Up to 16 megapixels coloa-js is faster on an eighth of the hardware.** `/size` and
  `/crop` take 20 to 45 % less time, `/get` with detection about half.
- **Detection** stays about twice as fast as long as the photo fits comfortably. The first
  detection on Python coloa took 3.8 s, its cold start; coloa-js has none.
- **At 42.7 megapixels the 2 cores run out.** `/webp`, `/get` and detection are 0.6 to
  1 s slower than on 16 cores, and coloa-js scatters more: `/webp` took 6.9 to 10.7 s,
  detection 3.7 to 7.2 s, against 7.2 to 7.8 s and 4.0 to 5.5 s on Python coloa.
  Decoding, encoding and detection share two cores, and a full-size WebP of 43
  megapixels is the slowest job there is.
- **Files** from coloa-js are 35 to 45 % smaller on every route, for example 2.0 MB
  against 3.8 MB for `/webp` at 8000 px; part of that is Python coloa's quality 100 on
  `/webp`.
- **5 requests from one place** are a small sample, and the 8000 px photo is scaled up,
  so it is smoother than a real photo of that size. The numbers show the direction, not
  exact factors.