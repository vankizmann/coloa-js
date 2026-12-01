# PDF

A PDF is accepted by every image route. Its first page is rendered to an image, and
the route then treats that image like any other upload. Python coloa did the same with
PyMuPDF at 300 DPI; coloa-js uses the mupdf package, which comes from the same maker.

```
POST /size   file=document.pdf  size=600,auto
GET  /get?url=https://…/document.pdf&size=600,600
```

## Input

| ID | Case | Request |
|---|---|---|
| PDF-01 | First page only | 3-page PDF, `/size` |
| | 200, `image/webp`, shows page 1 | |
| PDF-02 | Rendered at 300 DPI | A4 page, `/webp` |
| | 2480×3509 px, same as Python coloa, which used the same renderer | |
| PDF-03 | Page size kept | A4 landscape page, `/size?size=600,auto` |
| | 600×424, landscape | |
| PDF-04 | Every route | the same PDF on `/size`, `/crop`, `/webp`, `/get` |
| | each answers like it does for an image | |
| PDF-05 | White background | page with a transparent background |
| | rendered on white, no transparency | |
| PDF-06 | Upload and URL | the same PDF as upload and as URL |
| | identical output | |

## Errors

| ID | Case | Request |
|---|---|---|
| PDF-10 | Password protected | encrypted PDF |
| | 422 with error message | |
| PDF-11 | No pages | PDF with zero pages |
| | 422 | |
| PDF-12 | Broken file | truncated PDF |
| | 422 | |
| PDF-13 | Page too large | page that renders above 80 MP at 300 DPI, such as a poster |
| | DPI lowered until the page fits the 80 MP limit | |

## Performance

| ID | Case | Request |
|---|---|---|
| PDF-30 | Render time | A4 text page, warmed up |
| | rendering itself ≤ 300 ms | |