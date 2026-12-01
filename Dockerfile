# Dependencies are installed with Bun inside Linux, so the native binaries of
# sharp and onnxruntime-node match the server. Bun stays in this stage only.
FROM oven/bun:1.4 AS install

WORKDIR /app

COPY package.json bun.lock ./

RUN bun install --production --frozen-lockfile

# onnxruntime-node ships binaries for every platform (about 250 MB); only the
# one for this container's architecture is kept.
RUN arch=$(uname -m | sed 's/x86_64/x64/; s/aarch64/arm64/') \
    && find node_modules/onnxruntime-node/bin/napi-v6 -mindepth 2 -maxdepth 2 ! -path "*/linux/$arch" -exec rm -rf {} +

# llms.txt, which the server serves at its root, is built from the docs pages for
# using coloa. The docs only exist in this stage; the image gets the one file.
FROM node:24-slim AS llms

WORKDIR /app

COPY scripts/llms.ts ./scripts/llms.ts
COPY docs/guide ./docs/guide
COPY docs/api ./docs/api

RUN mkdir -p public && node scripts/llms.ts

FROM node:24-slim

WORKDIR /app

ENV NODE_ENV=production \
    PORT=8000 \
    STORAGE=/data/storage \
    UV_THREADPOOL_SIZE=6

COPY --from=install /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY public ./public
COPY --from=llms /app/public/llms.txt ./public/llms.txt
COPY weights/yolo26n.onnx ./weights/yolo26n.onnx

RUN mkdir -p /data/storage && chown -R node:node /data

USER node

EXPOSE 8000

HEALTHCHECK --interval=10s --timeout=3s --start-period=20s \
    CMD node -e "fetch('http://localhost:' + process.env.PORT + '/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "src/server.ts"]
