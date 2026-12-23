# Third-Party Licenses & Dependency Provenance

ThumbBatch is strictly zero-backend, zero-analytics, and bundles only a single vendored client-side library for local ZIP archive generation.

## fflate (`src/fflate.min.js`)

- **Package:** `fflate` (fast JavaScript compression & ZIP archive library)
- **Author:** Arjun Barrett (`101arrowz`)
- **Upstream Repository:** https://github.com/101arrowz/fflate
- **License:** MIT License
- **Vendored File:** `src/fflate.min.js`
- **File Size:** `32,665` bytes
- **SHA-256 Checksum:** `c3b34f2e9f5e74d4d7d64e01cac7a0c01954c6c406414d42185c7b53d6875ddf`
- **MV3 CSP Audit:** Verified free of `eval(`, `new Function(`, remote script loading, or network calls.
- **Usage in ThumbBatch:** Loaded exclusively inside the isolated MV3 Offscreen Document (`src/offscreen.html`) for streaming `ZipPassThrough` (STORE mode for pre-compressed JPEG/WebP/PNG images) and `ZipDeflate` (DEFLATE mode for `index.csv` manifests).

### MIT License (fflate)

Copyright (c) 2020 Arjun Barrett

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
