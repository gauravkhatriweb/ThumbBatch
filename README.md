# 🖼️ ThumbBatch

> **Full-channel & bulk YouTube thumbnails. One click. Zero backend.**

ThumbBatch is a privacy-first Google Chrome Extension (Manifest V3) for creators, designers, and researchers who need clean, highest-resolution YouTube thumbnails—whether grabbing a single video thumbnail to clipboard or automatically scrolling and extracting **every available thumbnail across an entire YouTube channel** into structured local ZIP archives.

## ✨ Key Features

- **🚀 Full Channel Auto-Scrolling Extraction (Side Panel):** Click **Scan Entire Channel** on any YouTube channel to launch the persistent Chrome Side Panel. ThumbBatch continuously scrolls through YouTube's dynamic/virtualized feed, discovers and deduplicates every available video until the end of the feed is reached, and supports **Pause**, **Resume**, **Stop**, **Scan Again**, and **Clear Results** while preserving your discovered items and selections.
- **🔓 No 50-Video Cap:** The legacy hard-coded 50-thumbnail truncation (`slice(0, 50)`) has been completely removed. Channels with hundreds or thousands of videos are discovered progressively, rendered with a virtualized 2-column grid (constant O(1) DOM cards), and exported with multi-part streaming ZIP splitting (up to 250 thumbnails or 128 MB per archive) so large channels never exhaust browser memory. An optional, user-configurable safety cap defaults to **Unlimited (Full Channel)** and is always disclosed transparently if enabled.
- **🎬 Separate Content Types (Videos / Shorts / Live / All Tabs):** Scan **Videos**, **Shorts**, or **Live** streams independently without mixing content types—or choose **All Tabs** to scan every available tab on the channel sequentially while deduplicating cross-section video IDs and providing instant per-type filter tabs and title search.
- **🎛️ Advanced Quality & Output Format Selection:** Choose between **Best Available** (default), **Maximum Quality**, **HD (`1280×720+`)**, **SD (`640×480`)**, and **Standard (`480×360`)** in both Single Video Mode and Bulk Channel Mode—with an optional **Fallback if unavailable** toggle, honest verified pixel dimension badges on every thumbnail card, live fallback count disclosure, and genuine client-side format conversion (**Original**, **JPG**, **PNG**, **WebP** including native `vi_webp` support).
- **⚡ Single Video Mode:** Probes all available YouTube thumbnail variants concurrently with byte-level caching (zero repeated requests), shows live previews and verified pixel dimensions (never inflating labels beyond actual decoded dimensions), and lets you download or copy the exact chosen version.
- **📦 Resilient Local ZIP Packaging:** Bulk exports run inside an MV3 Offscreen Document orchestrated by the background service worker using `fflate.ZipPassThrough` (STORE mode—no wasted CPU re-compressing JPEGs), readable Unicode-safe filenames (`001_Video_Title_videoId.jpg`), and an `index.csv` manifest. Closing the popup never interrupts an active scan or download.
- **♿ Accessible & Dependable UI:** Full keyboard navigation (`Arrow` keys, `Home`/`End`, `Space`/`Enter`, `Shift`-range selection), screen-reader live announcements, WCAG 2.1 AA contrast in light and dark themes, native drag-and-drop (`DownloadURL`), and truthful download completion tracking via `chrome.downloads.onChanged`.
- **🔒 100% Local & Privacy-First:** Zero backend, zero accounts, zero analytics, zero tracking. Every fetch goes directly from your browser to YouTube's public image CDN (`i.ytimg.com`).

## 🚀 Installation (Developer Mode)

1. **Clone or download** this repository:
   ```bash
   git clone https://github.com/gauravkhatriweb/ThumbBatch.git
   ```
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the `src` folder inside `ThumbBatch`.
5. Pin ThumbBatch to your Chrome toolbar for one-click access.

## 📖 How to Use

### Extracting an Entire YouTube Channel
1. Navigate to any YouTube channel (e.g., `youtube.com/@channel/videos`, `/shorts`, `/streams`, or the channel home page).
2. Click the **ThumbBatch** icon in the Chrome toolbar.
3. Choose the target content type (**Videos**, **Shorts**, **Live**, or **All Tabs**) and click **Scan Entire Channel**.
4. The persistent **ThumbBatch Side Panel** opens and continuously scrolls the channel until the available feed is exhausted:
   - Monitor live **Discovered**, **Loaded**, **Unavailable**, and **Selected** counters (plus YouTube's exposed channel header count when available).
   - Use **Pause Scanning** / **Resume Scanning** / **Stop Scanning** at any time without losing progress or selections.
   - Filter by **All / Videos / Shorts / Live**, search by title or video ID, toggle individual cards (supports `Shift+Click` range selection), and browse cleanly with pagination.
5. Click **Download ZIP** to package all selected highest-resolution thumbnails (plus `index.csv`) locally.

### Downloading or Copying a Single Thumbnail
1. Open any YouTube video (`/watch?v=`, `/shorts/`, `/live/`, `/embed/`, or `youtu.be/`).
2. Click the **ThumbBatch** toolbar icon.
3. Click **Download** (or press `Enter`) to save the `.jpg`, or click **Copy** (or press `Cmd/Ctrl+C`) to copy the PNG image and escaped link to your clipboard.

### Quick Visible Scan (Search, Playlists, Home Feed)
1. On any non-channel YouTube listing page, click the **ThumbBatch** icon to grab all currently loaded thumbnails (with no 50-video limit) or click **Open Scanner Panel** for continuous auto-scrolling.

## 🛠️ Architecture & Tech Stack

- **Chrome Extension (`src/`):** Manifest V3 with ES modules (`background.js` service worker coordinator, `sidepanel.*` persistent UI, `channel-scanner.js` continuous DOM/MutationObserver infinite-scroll controller, `offscreen.*` resilient `fflate.ZipPassThrough` packager, and pure testable core modules in `src/lib/`).
- **Automated Tests (`tests/`):** Zero-dependency Node.js (`node:test`) unit, DOM-scanner, and MV3 background-coordinator tests (`npm test`).
- **Marketing Site (`web/`):** Next.js 16 (App Router, TypeScript, Tailwind CSS v4, Framer Motion, Radix UI).

## 🧪 Running Tests

Requires Node.js 20+:

```bash
npm test
```

## 🔐 Permissions Explained

ThumbBatch stays strictly scoped to YouTube and local browser storage:
- `activeTab` & `scripting`: Injects the YouTube scanner/extractor on demand when you start a scan.
- `sidePanel`: Hosts the persistent full-channel scanning interface that stays open across focus shifts and popup closure.
- `offscreen`: Runs local ZIP creation and Blob URL management cleanly outside ephemeral popups.
- `downloads`: Saves individual thumbnails and local `.zip` archives to your downloads folder and revokes Blob URLs once complete.
- `clipboardWrite`: Copies PNG thumbnails and escaped video links to your clipboard.
- `storage`: Stores optional local scanner preferences (such as an optional user-chosen safety cap) locally in `chrome.storage.local`.
- `host_permissions` (`*://www.youtube.com/*`, `*://m.youtube.com/*`, `*://i.ytimg.com/*`): Enables reliable Side Panel tab scanning, navigation detection, and CORS-safe image fetching strictly on YouTube and YouTube's image CDN—never on any other website.

## 📚 Documentation

- [Ultra-Premium Website Redesign Report](docs/THUMBBATCH_ULTRA_PREMIUM_WEBSITE_REDESIGN_REPORT.md)
- [Extension UI & UX Overhaul Report](docs/THUMBBATCH_UX_OVERHAUL_REPORT.md)
- [Premium Minimalist Landing Page Implementation Report](docs/THUMBBATCH_PREMIUM_LANDING_PAGE_IMPLEMENTATION_REPORT.md)
- [Landing Page Redesign Report](docs/THUMBBATCH_LANDING_PAGE_REDESIGN_REPORT.md)
- [Extension Stabilization Report](docs/THUMBBATCH_EXTENSION_STABILIZATION_REPORT.md)
- [Performance Optimization Report](docs/THUMBBATCH_PERFORMANCE_OPTIMIZATION_REPORT.md)
- [Thumbnail Quality Selection Report](docs/THUMBNAIL_QUALITY_SELECTION_REPORT.md)
- [Full Channel Extraction Implementation Report](docs/FULL_CHANNEL_EXTRACTION_IMPLEMENTATION_REPORT.md)
- [Complete Technical Audit & Roadmap](docs/THUMBBATCH_COMPLETE_TECHNICAL_AUDIT_AND_ROADMAP.md)
- [Third-Party Licenses & Provenance](src/THIRD_PARTY_LICENSES.md)
- [Landing Page Devlog](docs/devlog-landing-page.md)

## 🤝 Contributing

Contributions, bug reports, and pull requests are welcome!

## 📝 License

This project is licensed under the MIT License.
