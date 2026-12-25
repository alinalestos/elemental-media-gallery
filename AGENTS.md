# Media gallery: agent guide

Read this file first. Open other files only when the task needs them.

## What this is
A single-file, no-build, no-dependency local media gallery: `media-gallery.html` (HTML + CSS + JS in one file).
The user picks folders on their computer; the page lists every file in them (and subfolders), shows
thumbnails, and opens images/videos in a full-window viewer. Files are read in place through the
browser's File System Access API. Nothing is uploaded or copied. The page keeps a cache of the scan
and thumbnails in the browser (IndexedDB) and watches the folders for changes.

## Environment
- Target: Edge or Chrome on Windows (needs `showDirectoryPicker`). Firefox/Safari are not supported.
- Opened straight from disk (`file://`), or later from a local server (`http://localhost:PORT`, same port every time).
- Folder access fails inside a cross-origin iframe (SecurityError); the page shows a message then.
- The user replaces their saved copy of `media-gallery.html` with each new version you deliver.
  Always deliver the complete updated file.

## Rules for changes
1. Keep it one file, plain JS, no libraries, no build step, no network requests.
2. Do not read the whole file (about 1,400 lines). Run `python tools/dev.py outline`, then read only the
   functions you need.
3. Prefer small exact-string replacements over rewriting. After every change run
   `python tools/dev.py check` (extracts the script, runs `node --check`).
4. Never add a `webkitdirectory` / `<input type=file>` fallback: Chrome then shows an "upload files" prompt,
   which the user rejected. Files must only be read in place.
5. Do not upload, copy or import the user's files anywhere.
6. Keep the UX principles in `docs/BEHAVIOR.md` (no flicker, nothing visible until asked, remembered settings).
   Permission to read folders is requested ONLY from buttons (Reconnect all, Reconnect on a folder, Reconnect in the viewer), never from a click on the page or a thumbnail.
7. Escape gotcha: in HTML text use real characters (✕ ‹ ›). `\uXXXX` escapes work only inside JS strings.
   If you generate the file with a script, make sure the escapes are not double-escaped.
8. Deleting: never delete permanently and never claim the Recycle Bin is used. Browsers cannot reach it, so delete = move into
   `.gallery-trash` inside the gallery folder (`trashFile`). "Show in File Explorer" and "Open with default app" are shown disabled
   until a local helper/server exists (see `docs/DECISIONS.md`).
9. Update `docs/CHANGELOG.md` (one line per change) and, if behavior or structure changed,
   `docs/BEHAVIOR.md` / `docs/ARCHITECTURE.md`. Add non-obvious choices to `docs/DECISIONS.md`.

## Files
| File | Purpose |
|---|---|
| `media-gallery.html` | The whole app |
| `AGENTS.md` | This guide |
| `docs/ARCHITECTURE.md` | Code map, data model, storage, main flows |
| `docs/BEHAVIOR.md` | What the user asked for, as testable requirements |
| `docs/DECISIONS.md` | Why things are the way they are, platform limits, rejected ideas, known limits |
| `docs/CHANGELOG.md` | History of changes |
| `tools/dev.py` | `outline` (function index with line numbers) and `check` (syntax check) |
| `tools/smoke.js` | Headless-Chrome smoke test (ribbon layout, auto-hide, selection, viewer zoom) |

## Testing
- `python tools/dev.py check` always (syntax).
- Layout and behavior need a real browser. `tools/smoke.js` runs the page in headless Chrome with a fake in-memory folder:
  `cd tools && npm i puppeteer-core @sparticuz/chromium` once, then `node tools/smoke.js`. A Chrome DevTools MCP works too.
  Real folder picking (`showDirectoryPicker`) cannot be automated: inject fake entries as `tools/smoke.js` does (push a path object into `state.paths`, call `render()`).
- If you could not run a browser, say so instead of claiming it was tested.
