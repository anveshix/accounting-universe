# Third-party notices

The web app bundles the following third-party code. It keeps its own licence. The project's own code is under the proprietary licence in `LICENSE` (all rights reserved).

| Component                                            | Version                                                                                                                                | Used in                                                                                                                                                                                                                       | Licence                                                                                               | Copyright                                   |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| three.js                                             | 0.187.0 (npm, from `package-lock.json`)                                                                                                | `apps/web/src/experience/balanceScale.ts` (`heroScene.ts` is in the repository but not used), a separate chunk loaded only on the three screens that draw the 3-D scale; licence also shipped as `licenses/three-LICENSE.txt` | MIT (text below)                                                                                      | © 2010–2026 three.js authors                |
| Instrument Serif (Regular, Italic)                   | as committed (WOFF2 converted from the committed TTF with fontTools, Dec 2026; glyphs unchanged)                                       | `apps/web/src/fonts/`, headings                                                                                                                                                                                               | SIL Open Font License 1.1 (`apps/web/public/licenses/InstrumentSerif-OFL.txt`, shipped with the site) | © 2022 The Instrument Serif Project Authors |
| Instrument Sans (Regular, Bold)                      | as above                                                                                                                               | `apps/web/src/fonts/`, body text                                                                                                                                                                                              | SIL Open Font License 1.1 (`licenses/InstrumentSans-OFL.txt`)                                         | © 2022 The Instrument Sans Project Authors  |
| Noto Sans Devanagari (variable, weight axis 100–900) | as published by Fontsource 5.3.2 (`@fontsource-variable/noto-sans-devanagari`), devanagari subset, glyphs unchanged                    | `apps/web/src/fonts/`, Hindi text                                                                                                                                                                                             | SIL Open Font License 1.1 (`licenses/NotoSansDevanagari-OFL.txt`)                                     | © 2022 The Noto Project Authors             |
| JetBrains Mono (Regular, Bold)                       | as above                                                                                                                               | `apps/web/src/fonts/`, figures and code                                                                                                                                                                                       | SIL Open Font License 1.1 (`licenses/JetBrainsMono-OFL.txt`)                                          | © 2020 The JetBrains Mono Project Authors   |
| QR Code generator library (TypeScript)               | upstream `master`, fetched Dec 2026; SHA-256 of the unmodified file `239c01a99206650266402e8fe5dd34739e7d4e7190df215412fa0d3e2365afa2` | `apps/web/src/vendor/qrcodegen.ts` (verbatim, plus a `// @ts-nocheck` line and one `export` line), used by `apps/web/src/qr.ts` for QR codes on Classroom TLM pages and worksheets                                            | MIT (text below)                                                                                      | © Project Nayuki                            |

The FSRS-6 scheduler in `packages/curriculum/src/fsrs.ts` is this project's own code written from the published algorithm; ts-fsrs (MIT) was used only outside the repository to produce the reference numbers in `packages/curriculum/test/fsrs.test.ts`. No other third-party code, fonts or images are shipped with the site. (Until Dec 2026 this sentence said no fonts were committed; the fonts above had been added without a notice. The audit in `docs/AUDIT_2026_12.md` found it.) Build-time tools (Vite, TypeScript, Playwright, ESLint and others) are not shipped with the site; their licences are listed in `package-lock.json`.

---

## Licence text: three.js (MIT)

Source: https://github.com/mrdoob/three.js (`LICENSE`, npm package `three` 0.187.0)

```
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## Licence text: fonts (SIL Open Font License 1.1)

The full licence, with each family's copyright line, is in `apps/web/public/licenses/` and is published with the site at `/licenses/`. The fonts are not sold on their own and keep their original names; converting TTF to WOFF2 changes only the container format.

---

## Licence text: QR Code generator library (MIT)

Source: https://github.com/nayuki/QR-Code-generator (`typescript-javascript/qrcodegen.ts`), https://www.nayuki.io/page/qr-code-generator-library

Copyright © Project Nayuki. (MIT License)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

- The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
- The Software is provided "as is", without warranty of any kind, express or implied, including but not limited to the warranties of merchantability, fitness for a particular purpose and noninfringement. In no event shall the authors or copyright holders be liable for any claim, damages or other liability, whether in an action of contract, tort or otherwise, arising from, out of or in connection with the Software or the use or other dealings in the Software.

## MiniSearch (npm dependency of `apps/web`, not vendored)

Used by the offline Accounting Coach (`apps/web/src/coach/`) for fuzzy, prefix and field-weighted search over the app's own notes.
Source: https://github.com/lucaong/minisearch · Copyright © Luca Ongaro · MIT License.
