# Behavior requirements (from the user)

Each item is something the user asked for. Keep all of them working.

## Ribbon (top menu, Office style)
- Groups: **Folders** | **Type** | **Sort by** | **Thumbnails** | **Delete**, each with its name as a label under its controls, separated by delimiters (also after the last group). Compact, flat buttons; the selected option is tinted.
- Controls inside a group are laid out in two rows that fit the ribbon height: the first row gets the larger half (2 items: 1+1, 3: 2+1, 4: 2+2, 5: 3+2 ...). Hidden controls do not count.
- When the window is too narrow, groups collapse (Delete first, then Thumbnails, Sort by, Type, Folders) into one button "Name ▾" that opens the controls as a popup; they expand again when there is room. When all groups are collapsed the buttons keep a 6 px gap above the ribbon's bottom edge.
- The arrow at the right end (▲/▼) toggles auto-hide: the ribbon starts hiding at once (no delay timer, no extra click needed) with a short 0.12 s slide and is shown only while the pointer is within 24 px of the top edge or over the ribbon (or a popup is open); it slides away again as soon as the pointer leaves. Keyboard focus (Tab) also shows it. The choice is remembered.
- Nothing is shown until at least one folder is checked and a Type option is selected. Default Type = Media.
- Folders: **Add folder** button, **Reconnect all** (see below). Each folder appears in the list immediately, with a spinner and live file count while scanning.
- Type: All (every file) | Media (videos and images, **the default**) | Videos | Images (click an active one again to deselect it, which empties the grid).
- Sort by: Modified date | Name | Size | Random, plus a direction button (Descending/Ascending). Default: modified date, descending. Random makes a random order; clicking Random again or the direction button makes a new one.
- Thumbnails: a slider sets the target row height (100-400 px, default 220 px; the value is shown under the slider and remembered).
- Delete: checkbox **Confirm before deleting** (default on); **Delete (n)** and **Clear selection** appear when cards are selected.
- Thin progress bar under the ribbon while any scan runs.

## Folder tree
- Every folder has `+` (closed) / `−` (open) before its checkbox, shown only if it has subfolders; subfolders work the same at any depth.
- Closed folder: toggling its checkbox sets it and all descendants. Open folder: toggling affects only its own direct files.
- A file is visible if its own folder is checked. A checked folder therefore shows its files and those of checked subfolders.
- Closed folder with mixed descendant states shows an indeterminate checkbox.
- Checked/open state is remembered. New subfolders start checked. File count next to each folder includes subfolders.
- The tree scrolls inside a max-height box and keeps its scroll position on updates.
- Remove (✕) on a root folder also deletes its cached scan and thumbnails. "Reconnect" button appears for a folder without access, whether or not it has a cached scan.

## Files are read in place
- Never upload/copy/import files. No "upload" prompt. If the browser blocks folder access, show a message (not a fallback picker).
- Scan results are cached so reopening shows the list instantly with no permission prompt.
- Permission is requested only from buttons: **Reconnect all** at the top (shown only when more than one folder exists and some lack access), **Reconnect** on each such folder, and **Reconnect** inside the viewer when a file of such a folder is opened. Clicking anywhere else, including thumbnails, never prompts. Once access is granted the buttons for that folder disappear immediately. Granting starts the watch index at once.
- Removing a folder removes it completely: from Folders, from Reconnect all, from the saved list, and its cached scan and thumbnails; its background work stops. Chrome's "Allow on every visit" makes it persistent on http(s)/localhost origins.
- Reading the Windows Gallery/thumbnail database was requested but is impossible from a web page (see DECISIONS).

## Grid
- Hovering a card shows a `…` button in its top-right corner (always visible on touch screens); right-click opens the same menu.
  Menu order: **Select**, **Show in File Explorer**, **Delete**, **Open with default app**. The Explorer and default-app items are disabled with an explanation, because a web page cannot do them.
- **Select** shows a checkbox on every card and selects that card. Ctrl+click adds/removes a card, Shift+click selects from the last clicked card to the clicked card, plain click toggles while selecting, double-click opens. Ctrl+A selects all, Esc clears, Delete key deletes.
- Delete (menu, ribbon, Delete key) asks for confirmation with a checkbox "Don't ask me again" (same setting as the ribbon checkbox). Files are never deleted permanently: they are moved to `.gallery-trash` inside the gallery folder. Needs write permission, requested when deleting.
- **Justified gallery** (like Flickr / Google Photos): every row has one height, each card keeps its media's aspect ratio, and full rows fill the container width edge to edge. The gap between cards and to the window edges is 4 px, card corners are rounded 4 px. The last row is not stretched (it keeps the target height).
- Cards show only the thumbnail (video has a "Video" badge). No caption: the file name, folder and date/size are in the tooltip on hover. Click opens the viewer.
- Aspect ratios come from the file header (read before cards are shown), then from the thumbnail; they are cached so rows do not jump on later visits.
- Loads 100 cards at a time; scrolling to the bottom loads the next 100. Must not freeze on huge folders.
- Updates must not flicker: reconcile in place, keep thumbnails, keep scroll position.
- First scan shows files progressively (every >=100 new files, re-sorted), not only at the end.

## Watching (no Refresh button)
- On adding a folder and on opening the app, changes are detected: added, deleted and modified files are reflected.
  With "modified date, descending", new files appear first within a reasonable time (about 10 s, faster with FileSystemObserver).
- Status line shows counts, "checked <time>" and "watching for changes" (or "use Reconnect to watch for changes").
- While the watch index is built (first scan, or the deep check after opening) progress is shown in the folder's own row, in the same place as the file count while adding: spinner + `N files…` for a first scan, spinner + `38% · done/total` for the deep check. Nothing is added to the status line.
- Indexing starts immediately (on adding a folder, on granting access, on opening with access) and must not block the gallery: added, deleted and changed files appear while the index is still being built, newest first.

## Viewer
- Opens on thumbnail click, fills the window, keeps aspect ratio (letterbox), no gaps, no stretching. Default zoom: Fit to window.
- Top bar (right to left): ✕ (close, icon only), full-screen toggle, Delete, zoom select (10%, 20%, 30%, 50%, 75%, Fit to window, 100%, 110%, 125%, 150%, 200%, 300%, 400%, 600%, 800%), Loop (videos). Esc closes, F toggles full screen.
- Mouse wheel zooms at the pointer. When the media is larger than the window, moving the pointer to an edge brings that edge of the media to the window edge. The select shows the current zoom (e.g. 137%).
- Left/right buttons and arrow keys go to the previous/next item of the current gallery view (files with no preview are skipped). Delete key or button deletes the current file (same confirmation) and moves to the next item.
- All overlay elements (top bar, side buttons, video controls) are hidden and appear only when the pointer is over or near them. Avoid any initial flash.
- Video: autoplay, loop by default, custom control bar (play/pause, seek, time, mute). Loop and mute choices persist for later videos and after reopening the app. Click or Space toggles play/pause; touch tap shows controls for 3 s.
