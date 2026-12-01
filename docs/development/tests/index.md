# How tests work

Tests come first. Every API route has a spec page in `docs/development/tests/`, named after the
route, such as `docs/development/tests/crop.md`. The spec says what the route has to guarantee;
the test file `tests/routes/crop.test.ts` checks exactly those cases, and the code is written
until they pass.

## Case IDs

Each case in a spec has an ID made of the route name and a number, such as `CROP-03`.
The test for that case starts its name with the same ID, so a failing test points
straight at the line in the spec.

```ts
test('CROP-03 focus top right keeps the top right corner', async () => {
    // …
});
```

Numbers are grouped so a spec can grow without renumbering:

| Range | Group |
|---|---|
| 01–09 | Input: what the route accepts and returns |
| 10–19 | Errors: wrong or missing parameters, limits, unsupported files |
| 20–29 | Quality: file size and visual similarity of the output |
| 30–39 | Performance: time per request and behaviour under load |
| 40–49 | Formats: one case per accepted input format |

Cases in the 30–39 range that measure time run locally and are skipped in GitHub Actions
(`timedTest` in `tests/support/timing.ts`): the shared runners vary in speed, and a slow
neighbour must not stop a release. The load cases (`LOAD-*`) run only with
`bun run bench`.

## Spec layout

Each spec page uses one table per group. A case takes two rows: ID, case and request
first, then the expectation in the middle cell with the ID and request cells left
empty. The docs show that second row across the whole table.

```md
| ID | Case | Request |
|---|---|---|
| CROP-01 | Upload, exact size | `POST /crop` file=photo.jpg size=600,600 |
| | 200, `image/webp`, exactly 600×600 | |
```

| ID | Case | Request |
|---|---|---|
| CROP-01 | Upload, exact size | `POST /crop` file=photo.jpg size=600,600 |
| | 200, `image/webp`, exactly 600×600 | |

## Fixtures

Test images live in `tests/fixtures/`; the full list is in [Structure](/development/structure#tests). They include a detailed photo, a simple photo, a screenshot,
a PNG with transparency, a file close to the 20 MB limit and an image above the 80 MP
pixel limit.

## Running

```bash
bun run test
```