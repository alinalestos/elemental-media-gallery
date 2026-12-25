# Architecture

One file: `media-gallery.html` = `<style>` (CSS) + markup + one `<script>`. Use `python tools/dev.py outline`
for current line numbers. Sections of the script, in order:

1. Constants and helpers: `IMG`/`VID` extension sets, `SKIP` (desktop.ini, thumbs.db, .gallery-trash), `state`, `BATCH=100`,
   `kind(entry)` -> image|video|other, `size()`, `fmtDate()`, `uid()`.
2. Browser storage: `getDb()`, `idb(store,mode,fn)`.
3. Adding folders and scanning: `$('add').onclick` -> `showDirectoryPicker`; `addHandle`, `scan`, `walk`,
   `publish` (progressive display), `mkEntry`, `reconnect`, `removePath`.
4. Folder tree (Folders group): `buildTree`, `desc`, `toggleDir`, `nodeEl`, `renderNav`, `saveTree`.
5. Sort/filter handlers (chips with `data-f`, `data-s`, button `#dir`).
6. Thumbnails: queue `run`/`pump` (4 at a time), `makeThumb`, `io` (IntersectionObserver that loads a card when near the viewport).
7. Grid: `render(keep)` (filter, sort, status text, empty states) -> `setView` -> `paint()` (keyed in-place reconcile), `card`, `killCard`, infinite scroll via `sentinel` + `moreIO`.
8. Viewer: `openFile`, `showCurrent`, `neighbor`, `step`, `closeViewer`, zoom (`Z`, `layoutZoom`, `zoomBy`, `vzoom`), custom video controls (`bindVideo`, `#vctl`), `toggleFS`, `deleteCurrent`, `prefs` (loop/muted/confirmDelete), proximity UI (`ui`, `near`, `applyUI`), key handler.
8b. Selection, card menu, deletion: `sel`, `cardClick`, `applySelection`, `openCardMenu`, `confirmDelete`, `ensureWrite`, `trashFile`, `deleteItems`, `toast`.
8c. Ribbon: `fitRibbon`, `ribbonSigCheck`, `applyRibbonMode`, `closeRibbonPopups` (header `#ribbon`, groups `.rg`).
9. `#allow` button ("Reconnect all") requests permission for every non-live folder. Other permission requests: `reconnect(p)` (button on a folder) and the Reconnect button inside the viewer. Nothing else may request read permission (deleting requests readwrite in `ensureWrite`).
10. Watch index: `sync(p,deep)`, `pollAll`, `watchNative`, `rootInfo`/`fillInfo`/`updateIdx` (progress shown beside the folder name), `saveScan`, timers.
11. Init IIFE: restore saved folders + cached scans, `queryPermission`, start `pollAll`.

## Data model
`state = {paths:[], filter:'media'(default)|'all'|'video'|'image'|null, sort:'mtime'|'name'|'size'|'random', dir:'desc'|'asc'}`

Each root folder `p`:
- `uid, name, handle` (FileSystemDirectoryHandle), `entries[]`, `state` ('ready' has a file list, 'locked' has none yet)
- `entries[i] = {name, rel, size, mtime, getFile()}`; `rel` = `RootName/sub/dir/file.ext` (always prefixed with the root folder name)
- `off:Set` of directory paths whose checkbox is unchecked, `open:Set` of expanded directory paths
  (a file is visible iff `!p.off.has(directory of rel)`; the root folder path is `p.name`)
- `live` = read permission currently granted; `scanning`, `found` (scan progress); `progressive` (first scan shows files as found);
  `deepDone`, `syncing`, `cursor`, `idx` (`{done,total}` while a deep check runs) (watch state); `scanned` (time of last check); `dirs/dirsFor/dirsN` (tree cache built from entries)
- `on` is legacy and always true.

## Storage (all in the browser, never the user's files)
- IndexedDB `gallery` v2:
  - `folders` (keyPath `uid`): `{uid,name,handle,off[],open[]}`
  - `scans` (keyPath `uid`): `{uid,entries:[{name,rel,size,mtime,ar}],time}` (`ar` = width/height)
  - `thumbs` (key `uid|rel`): `{blob,size,mtime}`, a JPEG with the longer side 512 px (`t:2` = format version, older ones are regenerated). Valid only while size and mtime match; checked when `p.live`.
- localStorage `gallery-media-prefs`: `{loop:true,muted:false,confirmDelete:true,thumbH:220}`.

## Main flows
**Add folder:** picker -> `addHandle` creates `p` and shows it in Folders at once with spinner and live count -> `scan(p)`.
`walk` lists a directory, calls `getFile()` on files in chunks of 64 (for size and mtime) and recurses; up to 6 directories are read in parallel (`makeLimit`); a failed scan sets `out.dead` so stragglers stop. For a first scan,
`publish` copies results into `p.entries` every >=100 new files and >=500 ms and calls `render(true)`.
At the end the list is saved to `scans`.

**Open app:** init loads `folders` + `scans`. Folders with a cached scan show immediately (`live=false`).
If `queryPermission` is granted, `live=true`. Non-live folders show the **Reconnect all** button and a Reconnect button on each folder. Clicking requests
permission (a user gesture is required), then `renderNav()` removes the buttons at once, then `scan` (no cache) or `pollAll` (cached).
Clicking a thumbnail of a non-live folder opens the viewer with a message and a Reconnect button (no automatic prompt).

**Watch index:** `pollAll(auto)` runs every 10 s (timer calls pass `auto=true` and back off: next check not before 5x the last check duration; with `FileSystemObserver` active only every 60 s), on tab focus/visible, right after permission grants, and (if the
browser has `FileSystemObserver`) 0.8 s after a native change event. Folders are synced in parallel (`p.syncing` guards each).
`sync(p,deep)` walks the tree directory by directory. For each directory it diffs the listing against the cached entries,
calls `getFile()` for new files first, then for files to verify (all when `deep`, the first check after opening; otherwise the 150 most
recent plus a rotating 400), and applies the result to `cur` immediately. `pub()` copies `cur` to `p.entries` and calls
`render(true)` at most every 500 ms, so changes appear before the walk finishes. Subdirectories are visited new-first, then by newest
file, so recent changes surface early. Directories missing from the walk are removed at the end. `saveScan` runs once at the end
if anything changed; thumbnails of removed files are deleted from `thumbs`. `pub()` spaces renders by 4x the last render time (min 500 ms). Unchanged entries keep object identity so their cards are reused.
Progress is shown in the folder's own row, in the same place as the file count (`rootInfo` + `fillInfo`, refreshed by `updateIdx()`):
spinner + `N files…` during a first scan, spinner + `38% · 3,200/8,400` during a deep check; the row shows the final file count when done.
There is no separate progress block in the status area.

**Render:** `render(keep)` -> `renderNav()` (tree) -> filter by type and folder checkboxes -> sort -> `setView(items,keep)`.
`paint()` reconciles `#grid` against `view.items.slice(0,view.limit)` keyed by `uid|rel`: keeps correct cards, moves or creates
others, removes extras. A card is rebuilt if its entry's size or mtime changed. No full redraw, so no flicker.
`keep=true` preserves how many cards are already loaded (used during scans); otherwise the limit resets to `BATCH`.
Scrolling to the sentinel adds `BATCH` more.

**Thumbnails:** `card._load` (triggered by `io`) reads the cache, optionally validates with `getFile()`, else generates
(`makeThumb`: image via `Image`, video by seeking to ~10% and drawing a frame), stores it, shows it.

**Viewer:** `#viewer` is a fixed full-window layer. The media element (`img`/`video`) is sized to its natural size and placed with
`transform: translate() scale()` (origin 0 0) by `layoutZoom()`. Scale 1 = 100%; mode `fit` = fit to window (also scales up small media).
Per axis: if the displayed size is <= window it is centered; otherwise its offset is `(window - size) * pointerFraction`, so the pointer at an
edge shows that edge of the media and the point under the pointer stays fixed while zooming (wheel: `zoomBy(exp(-deltaY*0.0015))`).
`#vzoom` select has presets (10..800%, Fit to window) and a hidden `custom` option that shows the current percentage.
Video uses custom controls (`#vctl`: play/pause, seek, time, mute) because native controls would be scaled/clipped by the zoom.
Navigation uses `view.items` (skips `other` files). Overlay elements have class `vfade` and show only when `applyUI` says the pointer is near
(top bar 60 px, side buttons 80 px, video controls in the bottom 110 px); a touch tap shows them for 3 s.
Video: autoplay, `loop`/`muted` from `prefs`. Keys: Left/Right, Delete, F (full screen), + / - / 0 (zoom), Space, Esc.
Full screen uses `#viewer.requestFullscreen()`; modals and toasts are appended to `document.fullscreenElement||document.body` so they stay visible.

## Removing a folder
`removePath(p)` sets `p.removed` (all background work checks it: `sync`, `pub`, `saveScan`, `saveTree`, `scan`), removes `p` from `state.paths`, renders, then deletes its records from `folders`, `scans` and `thumbs`.

## Performance notes
- Entry objects cache `e.k` (type) and `e.dir`; scan cache stores only name, rel, size, mtime.
- Image thumbnails use `createImageBitmap(file,{resizeWidth:320})` (decodes at reduced size), falling back to `Image`.
- The folder tree is rebuilt at most every 1.5 s while a scan/sync runs.
- Grid updates are keyed reconciliation, thumbnails are loaded only near the viewport, 4 at a time.

## Ribbon (top menu)
`fitRibbon()` also sets `.all-collapsed` on `#rbody` (adds bottom padding so collapsed buttons do not touch the edge).
Controls inside a group sit in `.rg-grid`; `layoutGrids()` sets `grid-template-columns: repeat(ceil(visible/2), auto)` so there are always two rows. `header#ribbon` > `#rbody` > `section.rg[data-g]` groups (Folders, Type, Sort by, Delete), each with a `.rg-btn` (visible only when collapsed),
`.rg-body` (the controls) and `.rg-label`. `fitRibbon()` collapses groups in `RG_ORDER` (delete, thumbs, sort, type, folders) until `#rbody` fits; a collapsed
group opens as a popup under its button. Re-fit happens on width change (ResizeObserver) and when `ribbonSigCheck()` sees a visibility change.
`#pin` toggles auto-hide (`.ribbon.auto`, stored in localStorage `gallery-ribbon-auto`): hidden above the window, shown when the pointer is within 24 px of the
top, over the ribbon, or a popup is open (pointermove handler, no timers; the only animation is `transition: transform .12s ease-out` on `.ribbon`; `:has(:focus-visible)` keeps it open for keyboard users only,
because `:focus-within` would keep it open after a mouse click on a button).

## Selection and deletion
- `sel = {on, keys:Set(uid|rel), anchor}`. Ctrl/Cmd+click toggles, Shift+click selects the range (anchor to clicked, in `view.items` order), in select mode a plain click
  toggles, double-click opens. Ctrl+A selects everything in the view, Esc clears, Delete deletes. The selection is pruned to the current view in `setView`.
- Card menu (`...` button or right click): Select, Show in File Explorer (disabled), Delete (acts on the whole selection when the card is selected), Open with default app (disabled).
- `deleteItems(items)`: confirm (unless `prefs.confirmDelete` is false), `ensureWrite(p)` (readwrite permission, requested from the button click), `trashFile` for each file
  (`FileSystemFileHandle.move()` if available, else copy + verify size + `removeEntry`), then update `p.entries`, scan cache and thumbnails, `render(true)`.
- Cards are `div[role=button]` (they contain a checkbox and a button, so they cannot be `<button>`).

## Grid layout (justified rows)
`#grid` is `position:relative`; cards are `position:absolute` with `left/top/width/height` set by `layoutGrid()`. Row building: add cards until the row at the target height `prefs.thumbH`
reaches the container width, keep the last card only if that brings the row height closer to the target, scale the row to fill the width exactly (`GAP`=4), the last row keeps the target height.
`paint()` calls `layoutGrid()` after reconciling; `scheduleGrid()` (rAF) is used for slider input, container resize (`ResizeObserver` on `#grid`) and late aspect ratios.
Aspect ratio per entry `e.ar` (width/height): from the cache, else `ensureARs()` parses the first 256 KB of images (`parseAR`: JPEG incl. EXIF rotation, PNG, GIF, WebP, BMP) for the cards about to be shown,
else the thumbnail's natural size (`img.onload` in `card()`), else a default (1.5; 1.78 for video; 1 for other files). New ratios are saved to the scan cache after 3 s (`noteAR`).
`html{overflow-y:scroll}` keeps the width stable (no scrollbar-induced re-layout loops). The slider (`#tsize`, group `thumbs`) stores `prefs.thumbH`.
`main` has 4 px padding, so the gap to the window edges matches `GAP` (the between-card gap).
