# Third-party notices

The web app bundles the following third-party code. It keeps its own licence. The project's own code has no licence yet (see README → *License*).

| Component | Version | Used in | Licence | Copyright |
|---|---|---|---|---|
| three.js | 0.187.0 (npm, from `package-lock.json`) | `apps/web/src/experience/heroScene.ts` and `balanceScale.ts`, bundled into the site build | MIT (text below) | © 2010–2026 three.js authors |
| QR Code generator library (TypeScript) | upstream `master`, fetched Dec 2026; SHA-256 of the unmodified file `239c01a99206650266402e8fe5dd34739e7d4e7190df215412fa0d3e2365afa2` | `apps/web/src/vendor/qrcodegen.ts` (verbatim, plus a `// @ts-nocheck` line and one `export` line), used by `apps/web/src/qr.ts` for QR codes on Classroom TLM pages and worksheets | MIT (text below) | © Project Nayuki |

The FSRS-6 scheduler in `packages/curriculum/src/fsrs.ts` is this project's own code written from the published algorithm; ts-fsrs (MIT) was used only outside the repository to produce the reference numbers in `packages/curriculum/test/fsrs.test.ts`. No other third-party code (apart from the vendored QR generator above), fonts or images are committed to this repository. Build-time tools (Vite, TypeScript, Playwright, ESLint and others) are not shipped with the site; their licences are listed in `package-lock.json`.

---

## Licence text: three.js (MIT)

---

## Licence text: QR Code generator library (MIT)

Source: https://github.com/nayuki/QR-Code-generator (`typescript-javascript/qrcodegen.ts`), https://www.nayuki.io/page/qr-code-generator-library

Copyright © Project Nayuki. (MIT License)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

* The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
* The Software is provided "as is", without warranty of any kind, express or implied, including but not limited to the warranties of merchantability, fitness for a particular purpose and noninfringement. In no event shall the authors or copyright holders be liable for any claim, damages or other liability, whether in an action of contract, tort or otherwise, arising from, out of or in connection with the Software or the use or other dealings in the Software.
