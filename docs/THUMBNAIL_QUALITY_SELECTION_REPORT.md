# THUMBBATCH — ADVANCED THUMBNAIL QUALITY SELECTION & FORMAT CONVERSION REPORT

> **Feature:** User-Controlled Thumbnail Quality Selection, Honest Dimension Verification, Fallback Tracking, & Real Output Format Conversion
> **Repository:** `https://github.com/gauravkhatriweb/ThumbBatch.git`
> **Date:** 2026-12-23
> **Architecture Posture:** 100% Local, Zero-Backend, Manifest V3

---

## 1. Executive Summary

Previously, ThumbBatch always resolved thumbnails silently using a fixed fallback chain (`maxresdefault` → `sddefault` → `hqdefault` → `mqdefault`) and only offered raw `.jpg` output—giving users no control over quality or file format, no visibility into which bulk thumbnails fell back to lower resolutions, and no protection against inflated resolution labels.

This upgrade introduces an end-to-end **Quality Selection & Output Format System** across Single Video Mode, Quick Bulk Mode, and the Persistent Full-Channel Side Panel:
- **5 Accessible Quality Presets** (**Best Available** [default], **Maximum Quality**, **HD**, **SD**, **Standard**) persisted consistently across the entire scanning session.
- **Strict, Honest Dimension Verification:** Every verified thumbnail is inspected via pure-JS binary header parsing (JPEG `SOF0`/`SOF2`, PNG `IHDR`, WebP `VP8`/`VP8L`/`VP8X`) and browser decoding (`createImageBitmap`). Images are **never** labeled HD, Full HD, or 4K unless actual decoded pixel dimensions justify it (`>= 1280×720` for HD, `>= 1920×1080` for Full HD, `>= 3840×2160` for 4K UHD).
- **Transparent Fallback Control:** An optional **Fallback to lower quality if unavailable** toggle lets users decide whether missing preferred qualities fall back to a lower verified asset (clearly badged on each thumbnail card and counted in a live fallback summary) or are strictly skipped.
- **4 Real Output Formats (`Original`, `JPG`, `PNG`, `WebP`):** Uses native YouTube `/vi_webp/` when matching dimensions exist and performs real client-side `<canvas>`/`OffscreenCanvas` pixel transcoding with binary magic-byte validation—never renaming extensions without genuine conversion.
- **Bandwidth & Request Efficiency:** Uses bounded byte caching (`ThumbnailProbeCache`) so previewing, switching qualities, copying, and re-exporting never duplicate HTTP requests, and leverages `i.ytimg.com`'s live-verified `HTTP 206 Partial Content` (`Range: bytes=0-32767`) support during bulk channel probing to verify real pixel dimensions with ~70% less bandwidth.

---

## 2. YouTube CDN Behavior & Resolution Verification Findings

Live testing against `https://i.ytimg.com` confirmed key CDN realities that shape the resolver design:

| CDN Variant | Typical Pixel Dimensions | Aspect Ratio | Live Observed Behavior (`i.ytimg.com`) |
| :--- | :---: | :---: | :--- |
| `maxresdefault.jpg` | `1280×720` (HD) | 16:9 | Present on modern HD uploads (e.g., `j2OwxOGwadU`: `1280×720`, `112,182 B`). Returns `HTTP 404` on older/SD-only uploads (e.g., `jNQXAC9IVRw` from 2005) or `HTTP 200` with a `120×90` (`1,097 B`) grey camera placeholder on certain unavailable assets. |
| `sddefault.jpg` | `640×480` (SD) | 4:3 | Available on most post-2010 uploads (`j2OwxOGwadU`: `640×480`, `45,353 B`), absent (`404`) on very early legacy videos (`jNQXAC9IVRw`). |
| `hqdefault.jpg` | `480×360` (Standard) | 4:3 | Broadly available baseline even on 2005 uploads (`jNQXAC9IVRw`: `480×360`, `15,921 B`). |
| `mqdefault.jpg` | `320×180` (Standard) | 16:9 | Lightweight 16:9 preview (`~8–10 KB`), ideal for fast grid thumbnails without 4:3 letterbox bars. |
| `vi_webp/<id>/<variant>.webp` | Matches `/vi/` variant | Matches | Native YouTube WebP endpoint! Live check on `j2OwxOGwadU` returned `maxresdefault.webp` at `1280×720` in **`47,120 B`** (**58% smaller** than the `112,182 B` JPEG with zero client-side transcode loss). |
| `Range: bytes=0-32767` | Exact SOF0/SOF2 header | N/A | Live check confirmed `i.ytimg.com` responds with **`HTTP 206 Partial Content`** (`content-range: bytes 0-32767/112182`, `32,768 B`), containing complete JPEG `SOF0` pixel dimensions in the first 32 KB while saving ~71% download bandwidth during bulk channel scanning. |

---

## 3. Supported Quality Options & Fallback Behavior

### Quality Presets (`src/lib/thumbnail-resolver.js`)

| Option | Preset ID | Preferred Variant(s) | Minimum Verified Dimensions | Behavior with Fallback **ON** (default) | Behavior with Fallback **OFF** |
| :--- | :---: | :--- | :---: | :--- | :--- |
| **Best Available** *(Default)* | `best` | `maxresdefault` → `sddefault` → `hqdefault` → `mqdefault` | `width > 120` | Always picks highest verified resolution; never marks fallback. | Same (inherently automatic best). |
| **Maximum Quality** | `max` | `maxresdefault` | `width > 120` | Uses `maxresdefault`; falls back to `sddefault` → `hqdefault` → `mqdefault` and marks `usedFallback = true`. | Strictly requires `maxresdefault`; skips/discloses missing videos. |
| **HD** | `hd` | `maxresdefault` | **`width >= 1280 && height >= 720`** | Uses verified HD asset; if missing or `< 1280×720`, falls back downward and labels honestly (`SD`/`Standard`, **not** `HD`) with `usedFallback = true`. | Strictly requires verified `>= 1280×720`; rejects sub-HD assets even if `maxresdefault` returned a smaller frame. |
| **SD** | `sd` | `sddefault` | `width > 120` | Uses `sddefault` (`640×480`); falls back to `hqdefault` → `mqdefault` with `usedFallback = true`. | Strictly requires `sddefault`. |
| **Standard** | `standard` | `hqdefault` | `width > 120` | Uses `hqdefault` (`480×360`); falls back to `mqdefault` (`320×180`) with `usedFallback = true`. | Strictly requires `hqdefault`. |

### Honest Resolution Tier Classification (`classifyResolutionTier`)

Labels are derived **exclusively from verified decoded pixel dimensions** (never guessed from variant names):
- `width >= 3840 && height >= 2160` → **`4K UHD`**
- `width >= 1920 && height >= 1080` → **`Full HD`**
- `width >= 1280 && height >= 720` → **`HD`**
- `width >= 640 && height >= 480` → **`SD`**
- `width >= 320 && height >= 180` → **`Standard`**
- Smaller valid images (`> 120px` wide) → **`Low`** (displays raw `WxH`)
- `width <= 120` → **Rejected as YouTube placeholder** (`status: 'placeholder'`)

---

## 4. Output Formats & Trade-Offs (`src/lib/image-format.js`)

| Output Format | How It Works Internally | File Size | Compatibility | Visual Quality | Best Use Case |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Original** *(Default)* | Passes verified raw YouTube CDN bytes untouched (detecting real extension from magic bytes, typically `.jpg`). Zero re-encoding. | Small (~80–150 KB @ 720p) | Universal | Native source fidelity (no generational loss) | Fast everyday downloads & large channel archives |
| **JPG** | Passes native JPEG bytes through untouched (avoiding double-compression loss); transcodes non-JPEG sources via Canvas at `q=0.92` over opaque fill and verifies `FF D8 FF` signature. | Small (~80–150 KB @ 720p) | Universal (every OS, editor, CMS) | High (lossy) | Guaranteed `.jpg` output across mixed assets |
| **PNG** | Decodes via `createImageBitmap` → `OffscreenCanvas`/`<canvas>` → genuine `image/png`, verifying `89 50 4E 47` signature and `IHDR` dimensions. | Large (~4–8× JPG) | Universal + design tools | Lossless pixel fidelity (no additional artifacts) | Figma, Photoshop, archival editing, clipboard workflows |
| **WebP** | First checks YouTube's native `/vi_webp/<id>/<variant>.webp` at matching verified dimensions (`RIFF....WEBP`); falls back to genuine Canvas `image/webp` (`q=0.90`) with strict magic-byte validation. | Smallest (~40–60% smaller than JPG when native) | Modern browsers, Figma, Notion, web apps (limited in older legacy tools) | High visual quality at lowest size | Lightweight web embeds & compact bulk moodboards |

> **Anti-Spoofing Safeguard:** `convertImageToFormat()` inspects raw binary signatures (`inspectImageBytes`) on every output buffer. If a browser canvas encoder ever silently falls back to PNG when `image/webp` is requested, ThumbBatch explicitly throws an error rather than saving a PNG with a `.webp` extension.

---

## 5. Architecture & UI Implementation Summary

```mermaid
flowchart LR
    Prefs["Session Preferences\n(chrome.storage.local + background.js)\nqualityPreset · allowFallback · outputFormat"]

    subgraph Single["Single Video Mode (popup.js)"]
        SProbe["probeAllVariants(keepBytes=true)\n4 variants concurrently -> ThumbnailProbeCache"]
        SSelect["selectVariantFromProbed()\nInstant preview switch (0 extra fetches)"]
        SExport["convertImageToFormat() / native vi_webp\nDownload & Copy exact selected quality"]
    end

    subgraph Bulk["Full Channel Side Panel & Bulk Mode"]
        BProbe["Background Queue: probeVideoVariantSummary()\nHTTP 206 Range probes -> exact WxH metadata"]
        BState["scan-state.js: evaluateItemQuality()\nPer-card badge + live fallback count"]
        BExport["offscreen.js: resolveThumbnailForQuality()\n48 MB LRU cache + ZipPassThrough + index.csv"]
    end

    Prefs <--> SSelect
    Prefs <--> BState
    SProbe --> SSelect --> SExport
    BProbe --> BState --> BExport
```

### Key Code Changes
- **`src/lib/image-format.js` (New):** Pure binary JPEG/PNG/WebP header & dimension parser (`inspectImageBytes`) + genuine Canvas/OffscreenCanvas format converter (`convertImageToFormat`).
- **`src/lib/thumbnail-resolver.js` (Upgraded):** Adds all 5 `QUALITY_PRESET_CONFIG` definitions, honest `classifyResolutionTier`, `fetchAndVerifyVariant` (HTTP status, `image/*` MIME, non-empty check, magic bytes, `width > 120` placeholder guard, HTTP 206 Range support), bounded LRU `ThumbnailProbeCache`, `probeAllVariants`, `selectVariantFromProbed`, `resolveThumbnailForQuality`, and `probeVideoVariantSummary`.
- **`src/lib/scan-state.js` & `src/lib/filename.js` (Upgraded):** Persist `qualityPreset`, `allowFallback`, and `outputFormat` on the session; compute live per-card `qualityEval` and aggregate `computeQualityStats` (`exactMatchCount`, `fallbackCount`, `strictSkippedCount`, `unavailableCount`); add `Needs fallback` filter; enrich exported `index.csv` with `requested_quality`, `actual_variant`, `resolution`, `tier`, `used_fallback`, `output_format`, and `byte_size`.
- **`src/background.js` & `src/offscreen.js` (Upgraded):** Persist user quality/format preferences locally in `chrome.storage.local` (shared across Single Mode, Quick Bulk, and Side Panel throughout the session); upgrade background queue to multi-variant Range probing; forward quality/format/fallback parameters into `offscreen.js` with a 48 MB session byte cache and honest completion summaries (`Downloaded 332 thumbnails (18 via fallback, 15 unavailable) · PNG.`).
- **`src/popup.*` (Upgraded):** Single Video Mode displays live preview of the selected quality, verified dimensions badge, amber `Fallback` pill when applicable, unavailable overlay when strict quality is missing, quality/format dropdowns annotated with real per-variant dimensions, and availability summary. Quick Bulk Mode also gains compact quality/format/fallback controls and per-card badges.
- **`src/sidepanel.*` (Upgraded):** Displays real verified resolution pills (`1280×720 HD`, `↳ 480×360 Std`, `No match`) on every thumbnail card, adds a `Needs fallback` filter, shows a live breakdown banner (`HD: 312 native · 18 require fallback · 15 unavailable`), and updates the primary download button dynamically (`Download 347 thumbnails — Best Available` / `Download 347 thumbnails — HD · PNG`).

---

## 6. Verification & Test Results

### A. Automated Tests (`npm test` — `node --test tests/*.test.js`)

**Result: 31 / 31 Tests Passed, 0 Failed** (including all 9 new quality & format test suites in `tests/quality-selection.test.js` plus updated `tests/core.test.js` and `tests/background-coordinator.test.js`):

| Scenario Verified | Result | Evidence |
| :--- | :---: | :--- |
| **Maximum resolution available (`1280×720`)** | **Pass** | All 5 presets (`best`, `max`, `hd`, `sd`, `standard`) resolved cleanly; cache hit rate verified at **0 extra HTTP fetches** after initial 4-variant probe. |
| **Maximum resolution unavailable (`404`)** | **Pass** | `HD` with fallback ON returned `sddefault` (`640×480`), honestly labeled `SD` (never `HD`), with `usedFallback = true`; `HD` with fallback OFF returned `ok: false` (`preferred_quality_unavailable`). |
| **Only Standard quality exists (`480×360`)** | **Pass** | `Best Available` picked `hqdefault` (`480×360 · Standard`); `SD` fell back cleanly when ON and rejected cleanly when OFF. |
| **Mixed channel with differing per-video resolutions** | **Pass** | Across 4 heterogeneous videos (`1280×720`, `640×480`, `480×360`, unavailable), `computeQualityStats` reported exact `1 native · 2 fallback · 1 unavailable` (fallback ON) and `1 native · 2 strict-skipped · 1 unavailable` (fallback OFF); `Needs fallback` filter returned exactly the 2 fallback cards; background coordinator forwarded `hd` + `png` preferences into Offscreen export. |
| **YouTube 120×90 grey placeholder (`HTTP 200 OK`)** | **Pass** | Genuine `120×90` JPEG SOF0 header rejected with `status: 'placeholder'`; resolver fell back to verified `480×360` asset. |
| **Failed / malformed image requests** | **Pass** | Network exceptions (`network_error`), HTTP `429` (`rate_limited`), empty 0-byte body (`empty`), and `text/html` error page (`invalid_content_type`) all cleanly rejected and tracked. |
| **Real binary format inspection & conversion** | **Pass** | `inspectImageBytes` verified exact pixel dimensions across real JPEG `SOF0`, PNG `IHDR`, and WebP `VP8X` bytes; `convertImageToFormat` passed Original through untouched, converted JPG→PNG and JPG→WebP, and explicitly rejected simulated silent PNG fallback when WebP was requested. |
| **Honest tier classification** | **Pass** | Confirmed `1024×576` is labeled `SD` (never `HD`), `1280×720` is `HD` (never `Full HD`), `1920×1080` is `Full HD`, and `3840×2160` is `4K UHD`. |

### B. Live YouTube CDN Verification (`https://i.ytimg.com`)

Executed the exact production `src/lib/thumbnail-resolver.js` + `src/lib/image-format.js` against live `i.ytimg.com` assets:

| Video ID | `maxresdefault` | `sddefault` | `hqdefault` | `mqdefault` | Native `vi_webp` | Range (`0-32767`) Check |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`j2OwxOGwadU`** *(Modern HD)* | `1280×720 HD` (`112,182 B`) | `640×480 SD` (`45,353 B`) | `480×360 Standard` (`13,144 B`) | `320×180 Standard` (`9,337 B`) | `maxresdefault.webp`: `1280×720` (`47,120 B`, **-58%**) | **`HTTP 206`**, `32,768 B` → exact `1280×720` |
| **`jNQXAC9IVRw`** *(2005 Legacy)* | `unavailable (404)` | `unavailable (404)` | `480×360 Standard` (`15,921 B`) | `320×180 Standard` (`8,710 B`) | `hqdefault.webp`: `480×360` (`23,038 B`) | Exact `480×360` / `320×180` |
| **`AAAAAAAAAAA`** *(Nonexistent)* | `unavailable (404)` | `unavailable (404)` | `unavailable (404)` | `unavailable (404)` | `unavailable` | All rejected (`default.jpg` confirmed `404`, `1,097 B`) |

---

## 7. Known Limitations

1. **YouTube Upload Ceiling:** YouTube's public thumbnail CDN serves at most `1280×720` for `maxresdefault.jpg` on standard videos (even for 4K video uploads). ThumbBatch's tier classifier supports `Full HD` (`1920×1080`) and `4K UHD` (`3840×2160`) if YouTube ever serves larger thumbnails, and honestly displays `1280×720 · HD` for standard `maxresdefault` assets.
2. **4:3 Letterboxing on `sddefault` and `hqdefault`:** YouTube embeds black top/bottom bars inside `640×480` (`sddefault`) and `480×360` (`hqdefault`) assets for 16:9 videos. Because ThumbBatch preserves authentic CDN pixels unless converted, selecting `SD` or `Standard` downloads YouTube's exact 4:3 asset (auto-cropping letterbox bars remains a future optional enhancement).
3. **PNG File Size Overhead in Large Bulk ZIPs:** Transcoding hundreds of thumbnails to lossless PNG increases ZIP size ~4–8× relative to Original JPG or WebP and takes more client-side Canvas CPU time; the multi-part splitter (250 files/archive) and cancellation button protect browser stability during large PNG exports.
4. **Native Clipboard MIME Constraint:** The browser Async Clipboard API (`navigator.clipboard.write`) universally accepts `image/png` (not `image/jpeg` or `image/webp`), so the Single Video **Copy** action always encodes the **currently selected quality** cleanly to `image/png` regardless of the selected file download format.
5. **Desktop Chrome Manual UI Verification:** All production JS modules, binary parsers, and live `i.ytimg.com` responses were verified directly, while interactive clicking of the loaded unpacked extension inside a desktop Chrome window remains for local manual testing because a desktop Chrome binary is not installed inside this container.
