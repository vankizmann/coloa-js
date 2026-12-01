# Load

How the server behaves when many requests arrive at once. These tests run against
the production runtime (Node, not Bun) with `WORKERS=4` on 4 cores, using the
benchmark script instead of `bun test`.

The test mix: 70 % web images (2–4 MP), 25 % large JPEGs (12–24 MP), 5 % PNGs up to
15 MP, all scaled or cropped to 1920×1080.

## Throughput

| ID | Case | Load |
|---|---|---|
| LOAD-30 | Target throughput | test mix, constant load |
| | ≥ 10 images per second | |
| LOAD-31 | Response time | test mix at 10 images per second |
| | p95 ≤ 1.5 s | |
| LOAD-32 | Single request at full speed | one 1920×1080 crop, idle server |
| | ≤ 400 ms | |
| LOAD-33 | Large image does not block small ones | one 40 MP JPEG plus a stream of web images |
| | web images keep p95 ≤ 1.5 s while the large image runs | |
| LOAD-34 | Download does not hold a slot | 4 slow URL downloads plus uploads |
| | uploads are processed while the downloads wait | |

## Overload

| ID | Case | Load |
|---|---|---|
| LOAD-35 | Queue full | 4 running and 30 waiting, one more request |
| | 503 with `Retry-After` | |
| LOAD-36 | Same output under load | the same image with and without a full queue |
| | identical bytes, quality never changes with load | |
| LOAD-37 | Memory | test mix for 5 minutes |
| | memory stays below 1.5 GB | |