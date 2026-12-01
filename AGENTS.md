# AGENTS.md

## Syntax

Rules stack in three layers. `.editorconfig` is the baseline every file obeys,
`.docs/syntax/DEFAULT.md` adds what every language in this repository shares, and each
language file records only its additions and departures. Before writing or editing any
source file, read `DEFAULT.md` and then the file for the language you are touching;
the baseline is summarised below so you rarely need to open it.

| Writing      | Read                                                                                                           |
| ------------ | -------------------------------------------------------------------------------------------------------------- |
| Any file     | `.editorconfig` — baseline: UTF-8, LF line endings, 4-space indent, no final newline, no line-length limit     |
| Any language | `.docs/syntax/DEFAULT.md` — indentation, braces, spacing, quoting, trailing commas, naming, comments, packing, literal layout, statement flow, block opening gap |
| PHP          | `.docs/syntax/PHP.md` — optional type hints, docblocks, CakePHP underscore methods, constants                   |
| TypeScript   | `.docs/syntax/TYPESCRIPT.md` — deliberate loose typing, `name : type` spacing, import specifiers, `#src/` alias |
| SCSS         | `.docs/syntax/SCSS.md` — flat BEM selectors, block names from the View class, helpers import, forward chain     |

Every rule in the syntax files was measured against the existing codebase. Follow the
measured convention even where it contradicts general language advice; the files say
so explicitly where that happens (loose TypeScript types, absent PHP type hints,
unnested SCSS).

`.editorconfig` is a JetBrains export: beyond the universal keys above it carries
`ij_*` formatter settings per language. Where a syntax file and the editor config
disagree, the syntax file wins, because it was measured against the code and the
export was not.

Keep edits to the convention you are asked for. Tightening a type, adding a type hint,
or nesting a selector as a drive-by improvement is a departure from the measured rules,
not a cleanup.

## pico-js

The app uses `@kizmann/pico-js` as its helper library. Where pico-js has a function
for the job, call it instead of writing the code by hand or adding another package:
`Arr` for arrays, `Obj` for objects and dot paths, `Str` for strings, `Num` for numbers,
`Mix` for type checks and conversion, `Now` for dates, `Hash` and `Run` where they fit.

```ts
import { Arr, Obj, Str, Num, Mix } from "@kizmann/pico-js";
```

Its docs have an index for agents at https://vankizmann.github.io/pico-js/llms.txt and
everything in one file at https://vankizmann.github.io/pico-js/llms-full.txt. Read the
index to find the function, then its section for arguments and return value before using
it: the helpers accept loose input and do not always return what the native method
would. `Arr.unique([1, 1, 2])`, for example, returns `['1', '2']`, strings, not numbers.

The DOM, cookie and browser modules (`Dom`, `Cookie`, `Element`, `browser`, `device`)
need a browser and have no use on the server. In hot paths, such as per-pixel loops,
check https://vankizmann.github.io/pico-js/guide/performance and use native code where
it is much faster.

## Changelog

Every change a user of the package can notice gets a changelog entry in the same change:
a fixed bug, a new or changed function, a changed default, a new, renamed or reformatted
file in `dist/`, or a change to the `package.json` fields that pick the entry point
(`main`, `exports`, `type`, `files`). Refactors, tests, docs and tooling stay out.

- Each version is one page in `docs/changelog/`, named after the version, such as
  `docs/changelog/2.2.0.md`. The sidebar lists the files there, newest first, so a new
  version needs no config edit. Add to the newest page while it is unreleased, and
  create the next one after a release.
- The page starts with `# 2.2.0` and `Released 2026-12-01.`; when the release date shifts,
  update the date.
- Then comes `## Changelog` with a plain list, one line per change. New, changed, renamed,
  deprecated and removed things all go into this list; there are no category headings
  for them.
- When a change needs code to be updated, the same line names the quick fix, for example
  ``- `Any` is deprecated. Quick fix: replace `Any.` with `Mix.`.``
- Bug fixes follow in a `## Fixed` list. Name the function as the docs do (`Arr.cascade`,
  `Dom.find(el).replace`) and say what happens now and what happened before, in one or
  two sentences.
- Only an extensive change, such as a new build format, gets a short `##` section of its
  own after the fixes, with the details; its list line links to that section.
- A build change also updates the Builds table in `README.md`.

## Tests first

Every API route has a spec in `docs/development/tests/<route>.md` with numbered case IDs such as
`CROP-03`, and a test file `tests/routes/<route>.test.ts` whose test names start with those
IDs. A change to a route's behaviour updates the spec first, then the test, then the
code. `docs/development/tests/index.md` describes the format.

Node 24 runs the `.ts` files directly by stripping the types, so only erasable syntax
works: no `enum`, no `namespace`, no constructor parameter properties.

## Usage text

`/` and `/llms.txt` on the server show the docs pages for using coloa, joined by
`scripts/llms.ts`: `docs/guide/getting-started.md`, `docs/guide/endpoints.md` and the
pages in `docs/api/`. Write those pages with `https://coloa.example.com` as the address;
the server puts its `APP_URL` in its place. A change to the API therefore updates those
pages, and the server follows on its own; `tests/routes/usage.test.ts` runs every
`curl` example in them.
