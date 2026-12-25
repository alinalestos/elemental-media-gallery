# Changelog (oldest first)

Date of this summary: 2026-12-16.

1. First version: choose folders, options All/Videos/Images, nothing shown until options are selected, subfolders included, previews.
2. Files read in place with File System Access API; remembered folder handles; thumbnails cached in IndexedDB.
3. Folder shows in the folder list immediately with scanning indicator and progress bar.
4. Removed the `webkitdirectory` fallback (it caused the "upload" prompt); show an explanatory message instead.
5. Batched rendering with infinite scroll (100 at a time) and faster collator sorting.
6. Remember scan results: opens from cache without permission; permission requested on first click.
7. "All files" selected by default.
8. Sort group: modified date (default, descending), name, size; ascending/descending toggle; cards show date and size; scan stores mtime/size.
9. Folder tree with +/− and cascading checkbox rules; checked/open state persisted.
10. Progressive display during first scan (every >=100 files, throttled 500 ms).
11. Flicker fix: keyed in-place reconciliation of the grid (`paint`).
12. Full-window viewer: fit to window, close button, prev/next buttons and arrow keys, video autoplay + loop, persistent loop/mute.
13. Viewer fixes: real icons (escape bug), all overlays and video controls appear only near the pointer; click/Space pause; touch tap shows controls.
14. Watching replaces Refresh: periodic sync, optional FileSystemObserver, added/deleted/modified files update live.
15. Project documentation added (this archive).
16. Explicit "Allow access to saved folders" button replaces click-anywhere reconnect; watch index progress shown under the status; watch sync made incremental per directory (new files first, newest folders first) and parallel across folders, starts immediately after add/grant.
17. Permission only from buttons (no prompt from thumbnail clicks; viewer gets its own Reconnect button); buttons vanish once access is granted; "Allow access to saved folders" renamed "Reconnect all"; folder removal made complete (flags, observers, all three stores); optimizations (parallel scan, adaptive render/poll spacing, cached entry values, throttled tree, faster thumbnails, thumbnail cleanup).
18. Menu groups renamed Folders | Type | Sort by; Reconnect all only shown with more than one folder; watch-index progress moved from a separate status block into the folder row (spinner + percent + done/total).
19. Ribbon menu (collapsing groups, auto-hide arrow) with a Delete group; viewer: ✕ only, full-screen toggle, delete, zoom select + wheel zoom with pointer-edge panning, custom video controls; cards: `…` menu, selection (Ctrl/Shift/checkbox), delete to `.gallery-trash` with confirmation and "don't ask again". Explorer/default-app menu items present but disabled.
20. Ribbon polish: auto-hide is instant (no delay, no animation, not kept open by mouse focus), Type chip renamed "All", Type/Sort by/Delete controls in two rows so they fit, delimiter after the last group, smaller flat buttons. Added `tools/smoke.js` (headless Chrome test).
21. Ribbon: 6 px gap under the buttons when all groups are collapsed; short 0.12 s slide when hiding/showing.
22. Type: new option Media (videos + images), now the default; order All | Media | Videos | Images.

23. Justified gallery layout (equal row heights, edge-to-edge, 6 px gaps, 4 px corners, no captions, tooltip), aspect ratios from file headers and thumbnails (cached), 512 px thumbnails, new ribbon group Thumbnails with a size slider.

24. Grid gap between cards reduced from 6 px to 4 px.

25. Grid edge gap now 4 px too (`main` padding), matching the card gap.

26. Sort by: new Random option (stable seeded order; Random or the direction button makes a new order).
27. Thumbnail cache capped (THUMB_CAP=4000, target THUMB_KEEP=3000) with LRU eviction via a new `thumbmeta` IndexedDB store; old thumbnails are deleted on GC, on file deletion, and on folder removal so long browsing sessions no longer grow memory without bound.
