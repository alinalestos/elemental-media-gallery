# Decisions, platform limits, known limits

## Platform limits (not fixable in a web page)
- **No Windows thumbnail DB.** `thumbcache_*.db` and the Search index are protected system files keyed by internal hashes. A page cannot open them. The page builds its own thumbnail cache in IndexedDB instead.
- **No real file watching.** Browsers have no general watch API for local folders. Polling every 10 s (plus `FileSystemObserver` when present, which is not available everywhere) is used.
- **Permission needs a click.** `requestPermission()` only works after a user gesture, so only buttons ask for it (**Reconnect all**, per-folder **Reconnect**, viewer **Reconnect**). The earlier "first click anywhere" handler and the automatic prompt when opening a thumbnail were removed at the user's request. Persistent grants ("Allow on every visit") are only offered on http(s)/localhost pages, not `file://`.
- **Embedded pages are blocked.** `showDirectoryPicker` throws `SecurityError` inside cross-origin iframes. Open the file directly in a tab.
- **Autoplay with sound** may be blocked by the browser until the user has interacted with the page.

- **No Recycle Bin, Explorer or default-app launch.** Browsers cannot send files to the Windows Recycle Bin, open File Explorer, or start the default application. Deletion therefore moves files to `.gallery-trash` in the gallery folder (restorable by dragging them back). The two menu items for Explorer/default app are present but disabled. A planned local helper (small localhost server) could implement real `recycle`, `reveal` and `open`: add endpoints and enable those items by feature detection.
- **Permanent deletion is not offered.** `removeEntry()` alone would bypass any undo; it is only used after a verified copy to the trash folder when `move()` is unavailable.

- **Testing without a real folder picker.** `showDirectoryPicker` needs a user gesture and a native dialog, so automated tests inject fake entries (see `tools/smoke.js`).

## Choices
- Zoom/pan model: the visible part depends on the pointer position (pointer at an edge = media edge at window edge). It keeps the point under the pointer fixed while zooming and has no pan state, so there is no jump when crossing the fit size.
- Video uses custom controls because native controls are scaled and clipped when the video element is zoomed.
- Cards are `div[role=button]`, not `<button>`, because they contain a checkbox and a menu button.
- The confirm dialog and toasts are plain elements appended to the fullscreen element (a `<dialog>` outside it would not show in full screen).
- Single file, no dependencies, so the user can just replace one file.
- Removed the `<input webkitdirectory>` fallback: Chrome shows "Upload N files to this site?", the user does not want that.
- Scan stores `size` and `mtime` per file (needs one `getFile()` per file) because sorting by date/size needs them. Done in chunks of 64.
- Cache keys: thumbs `uid|rel`; validated by size+mtime only when the folder is `live` (so cached thumbs show without permission).
- Cards are keyed by `uid|rel`. Reuse depends on entry identity and equal size/mtime.
- First scan is progressive; re-scans of already cached folders replace the list only when complete (avoids files disappearing and reappearing).
- Overlay proximity is computed from pointer position (not CSS hover) so elements fade in before the pointer reaches them.
- Random sort is a seeded hash of `seed|uid|rel` (FNV-1a), not a shuffled array: cards keep their order across re-renders (scans, re-renders) because entry objects are recreated; clicking Random or the direction button changes the seed.
- `[hidden]` is overridden by `display:` rules, so elements with `display:flex` need an explicit `.x[hidden]{display:none}` rule.

## Optimizations done (keep them when editing)
- Parallel directory reads during the first scan (6 at once), chunked `getFile()` (64 at once).
- Adaptive render spacing (4x last render time) for progressive scan and sync.
- Cached per-entry type/dir, tree rebuild throttled, reduced-size image decoding for thumbnails, thumbnail cache cleanup for deleted files.
- Ideas not done: Web Worker for sorting/diffing very large lists, virtualized grid (DOM currently grows with scrolling), batching thumbnail cache reads.

## Grid layout notes
- Justified rows need every card's aspect ratio before layout, but the scan only knows names/sizes/dates. Reading the header of the images about to be shown (cheap, 256 KB slice) avoids visible row jumps; videos and unparsable formats (HEIC, AVIF, SVG) use a default until the thumbnail is made.
- Thumbnails are 512 px on the longer side (was 320) so the larger slider sizes stay sharp; the slider max is 400 px for that reason.
- Absolute positioning (instead of CSS grid/flex rows) keeps the keyed card reconciliation intact and makes slider/resize changes cheap.

## Known limits / ideas not done
- A modification to an old file in a very large folder can take a few minutes to be noticed (rotation).
- Folders with no files at any level are not shown in the tree (tree is built from files).
- Names with a `/` cannot occur on Windows; `rel` splitting relies on it.
- No rename/move, no search box, no drag-to-pan or touch pinch zoom, no slideshow, no restore-from-trash button (restore by moving files back in Explorer).
- Sort/filter/viewer preferences are not persisted except loop/mute, thumbnail size, confirm-before-delete and ribbon auto-hide (folder checked/open state is).
- Not tested in Firefox/Safari (unsupported).
