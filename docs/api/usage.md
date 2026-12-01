# llms.txt

The server explains its own API to AI agents, as Markdown with the server's own address
filled into every example.

```
GET /llms.txt
```

An agent that reads it calls the routes with `curl`, for web images and local files
alike. To point a coding agent at it, add one line to the project's `CLAUDE.md` or
`AGENTS.md`:

```
For resizing or cropping images, use coloa: read https://coloa.example.com/llms.txt
```

It answers right away and never waits in the queue. The cases are in the
[Usage spec](/development/tests/usage).