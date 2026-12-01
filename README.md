# coloa-js

An image API that resizes, crops and converts images to small, sharp WebP files. The
Node.js version of [coloa](https://github.com/vankizmann/coloa): the same routes, files
as good as reSmush.it's but about 15 % smaller, and object detection that keeps people
in the picture.

```bash
curl --fail -F file=@photo.jpg "https://coloa.example.com/crop?size=1200,630" -o social.webp
```

## Run

```bash
docker run -p 8000:8000 -e APP_URL=http://localhost:8000 kizmann/coloa-js:1
```

Then open `http://localhost:8000/llms.txt` for the API with the server's own address,
or read the docs below.

## Docs

https://vankizmann.github.io/coloa-js/

- [Getting started](https://vankizmann.github.io/coloa-js/guide/getting-started) and
  [Endpoints](https://vankizmann.github.io/coloa-js/guide/endpoints), for using the API
- [Performance](https://vankizmann.github.io/coloa-js/guide/performance), against
  reSmush.it, Python coloa and PHP Imagick
- [Setup](https://vankizmann.github.io/coloa-js/development/setup), for developing it:
  Node 24, Bun, `bun run dev`, `bun run test`

## License

MIT