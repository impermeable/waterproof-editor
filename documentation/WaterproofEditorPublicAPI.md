# Public API of the `WaterproofEditor` class

This document describes the public functions of the `WaterproofEditor` class
(defined in [`src/editor.ts`](../src/editor.ts)). The class is configured via a
[`WaterproofEditorConfig`](../src/api/types.ts) object and implements the
[`MessageHandlerEditor`](../src/api/MessageHandlerEditor.ts) interface, which
is the API surface expected by the extension-side webview message router.

Most methods are no-ops when the editor has not been initialized yet (i.e. when
no ProseMirror view exists). Positions and offsets used in this API are
**offsets relative to the on-disk text document**, unless stated otherwise; the
editor maps them to ProseMirror positions internally via its `Mapping`.

## Contents

- [Constructor](#constructor)
- [Lifecycle](#lifecycle)
  - [`init`](#initcontent-string-version-number--1-void)
  - [`refreshDocument`](#refreshdocumentcontent-string-version-number--1-void)
- [Document access and editing](#document-access-and-editing)
  - [`serializeDocument`](#serializedocument-string--undefined)
  - [`textContentOfInputAreas`](#textcontentofinputareasinclude-number--0)
  - [`insertSymbol`](#insertsymbol-symbolunicode-string-boolean)
  - [`replaceRange`](#replacerangestartoffset-number-endoffset-number-text-string-boolean)
  - [`applyEdit`](#applyedit-edit-offsetedit-options-object--boolean)
  - [`canApplyEdit`](#canapplyedit-edit-offsetedit-options-object--boolean)
  - [`executeProsemirrorCommand`](#executeprosemirrordcommandcmd-command-void)
- [Code cells, completions and snippets](#code-cells-completions-and-snippets)
  - [`handleCompletions`](#handlecompletionscompletions-arraycompletion-void)
  - [`handleSnippet`](#handlesnippettemplate-string-void)
  - [`updateNodeViewThemes`](#updatenodeviewthemestheme-themevoid-style-void)
  - [`handleHistoryChange`](#handlehistorychangetype-historychange-void)
- [UI state](#ui-state)
  - [`setShowLineNumbers`](#setshowlinenumbersshow-boolean-void)
  - [`setShowMenuItems`](#setshowmenuitemsshow-boolean-void)
  - [`setTeacherMode`](#setteachermodeisteacher-boolean-void)
  - [`setInputAreaStatus`](#setinputareastatusstatus-inputareastatus-void)
  - [`handleScroll`](#handlescrollinnerheight-number-void)
- [Diagnostics](#diagnostics)
  - [`setActiveDiagnostics`](#setactivediagnosticsdiagnostics-arrayoffsetdiagnostic-version-number-void)
  - [`pushDiagnostics`](#pushdiagnosticsdiagnostics-arrayoffsetdiagnostic-void)
  - [`removeDiagnostic`](#removediagnosticto-remove-offsetdiagnostic-boolean)
  - [`clearDiagnostics`](#cleardiagnostics-void)
  - [`getDiagnosticsInRange`](#getdiagnosticsinrangelow-number-high-number-truncationlevel-number--5)
  - [`getPartialDiagnosticsInRange`](#getpartialdiagnosticsinrangelow-number-high-number-truncationlevel-number--5)
  - [`diagnosticsMatchDocument`](#diagnosticsmatchdocument-readonly-boolean)
- [Progress and busy indicators](#progress-and-busy-indicators)
  - [`reportProgress`](#reportprogresscurrent-number-total-number-text-string-void)
  - [`startSpinner`](#startspinner-void)
  - [`stopSpinner`](#stopspinner-void)
  - [`setBusyIndicator`](#setbusyindicatorbusypos-number-void)
  - [`removeBusyIndicators`](#removebusyindicators-void)
- [Internal API](#internal-api)
  - [`executeCommand`](#executecommandcommand-string-void)
  - [`executeHelp`](#executehelp-void)
  - [`diagnosticsVersion`](#diagnosticsversion-readonly-number)

## Constructor

### `constructor(editorElement: HTMLElement, config: WaterproofEditorConfig, initialThemeStyle: ThemeStyle)`

Create a new `WaterproofEditor` instance.

| Parameter | Description |
| --- | --- |
| `editorElement` | The HTML element where the editor will be inserted in the document. |
| `config` | The configuration of the editor to use (see `WaterproofEditorConfig`). |
| `initialThemeStyle` | The theme style (`ThemeStyle.Light` or `ThemeStyle.Dark`) used for the code cells at startup. |

The constructor also detects the user's operating system from the user agent
(Windows, macOS, Linux, Unix or unknown) and creates a `ProgressBar` attached
to `editorElement`. No ProseMirror view is created yet; that happens in
[`init`](#initcontent-string-version-number--1-void).

## Lifecycle

### `init(content: string, version: number = 1): void`

Initialize the editor with the given document content.

- If the editor has already been initialized for the same `version`, this is a
  no-op.
- If the editor was initialized for a different version, the old view (and its
  menu bar / progress bar DOM) is removed and a fresh editor is created.
- The content is translated into a `WaterproofDocument` using the
  `documentConstructor` from the config, a ProseMirror document and a
  `Mapping` between the two are built, and the ProseMirror editor is created
  with the full plugin set (history, hints, input areas, math, switchable
  views, code cells, menu bar, keybindings, etc.).
- Line numbers are updated and the initial viewport is reported to the host.
- Finally the host application is notified that the editor is ready via
  `api.editorReady()`.

> Inferred from the function body; there is no TSDoc comment for this method.

### `refreshDocument(content: string, version: number = 1): void`

Replace the document content without tearing down the whole editor.

- No-op if the editor has not been initialized, or if the given `version`
  matches the version of the current mapping.
- Otherwise the content is re-parsed into a new `WaterproofDocument` and a new
  `Mapping`, and a new `EditorState` is created **reusing the existing
  plugins** of the current view. The view is then updated with this new state,
  line numbers are recomputed and the viewport is re-reported to the host.

Unlike [`init`](#initcontent-string-version-number--1-void), the ProseMirror
view object itself is kept, so editor-internal state (such as plugin state)
survives the refresh.

> Inferred from the function body; there is no TSDoc comment for this method.

## Document access and editing

### `serializeDocument(): string | undefined`

Serialize the current document to a string.

- **Returns** either the serialized document or `undefined` when the editor is
  not initialized.

Serialization is performed by the configured `DocumentSerializer` (a
`DefaultTagSerializer` built from the `tagConfiguration` is used when no
serializer is supplied in the config).

### `textContentOfInputAreas(include: number = 0): Array<[string, { start: number; end: number }]>`

Returns the text content of specified parts of the document as well as the
positions where the text starts.

- **Does not use the serializer**, but extracts the text content directly from
  the nodes.
- `include` is a bit mask built from `TextContentOfSpecifier`
  (`CODE = 1`, `MARKDOWN = 2`, `MATH_DISPLAY = 4`); only content of the
  selected types **inside input areas** is collected. Passing `0` includes
  nothing.
- Each entry is a tuple `[text, { start, end }]`, where `start` and `end` are
  offsets in the on-disk text document (computed through the mapping), so they
  can be used directly for edits or diagnostics.
- Returns an empty array when the editor or the mapping is not available.

### `insertSymbol(symbolUnicode: string): boolean`

Insert a symbol at the cursor position (replaces the current selection if there
is one).

- `symbolUnicode` is the unicode character to insert.
- **Returns** whether the operation was a success: `false` when the editor is
  not initialized or when the cursor position is not editable (e.g. inside a
  non-input-area of the document).

### `replaceRange(startOffset: number, endOffset: number, text: string): boolean`

Replaces the text between `startOffset` and `endOffset` (offsets relative to
the on-disk text document) by `text`.

- **Returns** whether the replacement was applied; `false` when the offsets
  could not be mapped.
- This is a convenience wrapper around [`applyEdit`](#applyedit-edit-offsetedit-options--boolean)
  without an `oldText` guard, so the replacement is applied as long as the
  offsets can be mapped.

### `applyEdit(edit: OffsetEdit, options: { requireEditable?: boolean } = {}): boolean`

Applies an offset-based edit, unless [`canApplyEdit`](#canapplyedit-edit-offsetedit-options--boolean)
says it can't be.

- `edit` is an `OffsetEdit`: `start`/`end` offsets relative to the on-disk text
  document, the `newText` to insert, and an optional `oldText` guard. When
  `oldText` is present, the edit is only applied if the document still contains
  exactly that text at these offsets, which guards against applying an edit
  computed for an older version of the document.
- `options.requireEditable`: when `true`, the edit is only applied if both
  endpoints lie in an editable part of the document.
- **Returns** whether the edit was applied.

### `canApplyEdit(edit: OffsetEdit, options: { requireEditable?: boolean } = {}): boolean`

Whether `edit` can be applied: its offsets can be mapped, its `oldText` (if
any) matches the document, and, with `requireEditable`, it lies in an editable
part of the document.

### `executeProsemirrorCommand(cmd: Command): void`

Execute a ProseMirror command on the editor.

- `cmd` is the ProseMirror command to execute. It is invoked with the current
  state, dispatcher and view, and is a no-op when the editor is not
  initialized.

## Code cells, completions and snippets

### `handleCompletions(completions: Array<Completion>): void`

Updates the dynamic autocomplete suggestions shown in the editor.

- `completions` is the array of (CodeMirror) completions to offer.
- The completions are applied to all active code cells.

### `handleSnippet(template: string): void`

Handle a snippet that should be inserted into the editor.

- `template` is the template string of the snippet that should be inserted.
- The editor determines which code cell the current selection belongs to and
  delegates the insertion to that cell's view, using the selection offsets
  relative to the cell content. No-op when there is no active code cell view or
  the selection does not fall inside one.

### `updateNodeViewThemes(theme: ThemeStyle): void`

Update the themestyle used inside of the code cells (switch between dark and
light).

- `theme` is either `ThemeStyle.Light` or `ThemeStyle.Dark`.
- All active code cell node views are updated to the given theme.

### `handleHistoryChange(type: HistoryChange): void`

Execute a history change (undo/redo) in the editor.

- `type` is `HistoryChange.Undo` or `HistoryChange.Redo`.
- No-op when the editor is not initialized.

## UI state

### `setShowLineNumbers(show: boolean): void`

Toggles line numbers for all codeblocks.

- The editor will show line numbers in the code cells when set to `true`.
- The setting is remembered and applied to the code cells via a transaction
  meta update; line numbers are recomputed afterwards.

### `setShowMenuItems(show: boolean): void`

Toggles showing menu items in the editor for students.

- The editor will show menu items to students when set to `true`.

### `setTeacherMode(isTeacher: boolean): void`

Updates the teacher mode.

- When in teacher mode, content outside of input areas becomes editable and
  other teacher-only functionalities are enabled.
- `isTeacher` indicates whether teacher mode is enabled. The input-area plugin
  is updated via a transaction and a `teacher-mode` CSS class is toggled on the
  editor element.

### `setInputAreaStatus(status: InputAreaStatus[]): void`

Updates the status of the input areas in the editor.

- `status[i]` corresponds to the i-th input area (starting at zero for the
  first input area). Each entry is an `InputAreaStatus`: `Correct`,
  `Incorrect`, `Invalid` or `OutOfView`.
- The statuses are applied to the qed-status plugin via a transaction.

### `handleScroll(innerHeight: number): void`

Report the currently visible part of the document to the host application.

- `innerHeight` is the height of the visible viewport (typically
  `window.innerHeight`).
- The editor determines the document positions at the top and bottom of the
  viewport, translates them to on-disk text offsets (with a small overestimate
  of the viewport by expanding to the surrounding block boundaries) and calls
  `api.viewportHint(start, end)`.
- No-op when the editor is not initialized or the positions/offsets cannot be
  determined.

> Inferred from the function body; there is no TSDoc comment for this method.

## Diagnostics

All diagnostics in this section are given as `OffsetDiagnostic` objects: a
`message`, a `severity` (`Severity.Error`, `Warning`, `Information` or
`Hint`), `startOffset`/`endOffset` relative to the on-disk text document, and
optional `segments` (pieces of the message, some of which carry an `OffsetEdit`
suggestion). The editor translates these offsets to ProseMirror positions when
storing them.

### `setActiveDiagnostics(diagnostics: Array<OffsetDiagnostic>, version?: number): void`

Sets the current set of diagnostics in the document. This function takes the
set of all diagnostics in the current document, translates the positions to
ProseMirror offsets and stores them.

- **Note:** calling this function overwrites the set of diagnostics. If you
  want to add a diagnostic use [`pushDiagnostics`](#pushdiagnosticsdiagnostics-arrayoffsetdiagnostic-void).
- `version` is the version of the document the diagnostics were computed for;
  it is used to determine whether the diagnostics still match the document (see
  [`diagnosticsMatchDocument`](#diagnosticsmatchdocument-readonly-boolean)).
- Diagnostics whose (mapped) range is empty (`start >= end`) are skipped.
- No-op when the mapping is not available.

### `pushDiagnostics(...diagnostics: Array<OffsetDiagnostic>): void`

Pushes the diagnostics to the array of diagnostics stored in the editor.

- In comparison to [`setActiveDiagnostics`](#setactivediagnosticsdiagnostics-arrayoffsetdiagnostic-version-number-void)
  this will keep the old diagnostics around.
- No-op when the mapping or the view is not available.

### `removeDiagnostic(toRemove: OffsetDiagnostic): boolean`

Removes the diagnostic `toRemove` from the set of stored diagnostics.

- **Note:** if `toRemove` occurs more than once, all instances will be removed!
- **Returns** whether any instance of `toRemove` was removed from the set of
  diagnostics. Two diagnostics are considered equal when their mapped start,
  end, message and severity all match.

### `clearDiagnostics(): void`

Removes all stored diagnostics and notifies the code cell views to refresh.

> Inferred from the function body; there is no TSDoc comment for this method.

### `getDiagnosticsInRange(low: number, high: number, truncationLevel: number = 5): Array<DiagnosticObjectProse>`

Returns the set of stored diagnostics in the range `low` to `high`.

- `low` / `high`: lower/upper bound for the diagnostic range (ProseMirror
  positions, i.e. the positions used internally by the editor).
- `truncationLevel`: if desired, only include diagnostics with a severity level
  below the `truncationLevel`.
- Only diagnostics **fully contained** in `[low, high]` are returned.

### `getPartialDiagnosticsInRange(low: number, high: number, truncationLevel: number = 5): Array<DiagnosticObjectProse>`

Returns the set of diagnostics for which the intersection of the diagnostic
range and the range `[low, high]` is non-empty. The ranges of these diagnostics
will be trimmed such that they are fully contained in `[low, high]`.

- `truncationLevel`: if desired, only include diagnostics with a severity level
  below the `truncationLevel`.

### `diagnosticsMatchDocument` (readonly `boolean`)

Whether the active diagnostics were computed for the document as it is shown
now. The edits of suggestions are expressed in document offsets, so they are
only offered while this holds. Concretely, this is `true` when
`setActiveDiagnostics` was called with a `version` equal to the version of the
current mapping.

## Progress and busy indicators

### `reportProgress(current: number, total: number, text?: string): void`

Report progress to the user via the progress bar attached to the editor
element.

- `current` / `total` describe the current progress and the total amount of
  work.
- `text` is an optional label shown alongside the progress.

> Inferred from the function body; there is no TSDoc comment for this method.

### `startSpinner(): void`

Start the spinner on the progress bar (used to indicate indeterminate
activity).

> Inferred from the function body; there is no TSDoc comment for this method.

### `stopSpinner(): void`

Stop the spinner on the progress bar.

> Inferred from the function body; there is no TSDoc comment for this method.

### `setBusyIndicator(busyPos: number): void`

Show a busy indicator at the given position in the document.

- `busyPos` is an offset relative to the on-disk text document; it is mapped to
  a ProseMirror position and passed to the active code cell views.
- Calling this repeatedly with the same offset is a no-op (the position is
  remembered to avoid redundant updates).
- No-op when the mapping, the view or any code cell view is unavailable.

> Inferred from the function body; there is no TSDoc comment for this method.

### `removeBusyIndicators(): void`

Remove all busy indicators from the code cell views and forget the previously
set position.

> Inferred from the function body; there is no TSDoc comment for this method.

## Internal API

The following members are public but marked `@internal`: they are used by the
editor package itself (plugins, keybindings) and are not meant to be called by
host applications directly.

### `executeCommand(command: string): void`

Execute a command in the host document via `api.executeCommand`. Used by the
editor, e.g. when the user presses the help keybinding.

### `executeHelp(): void`

Ask the host application to open the help, via `api.executeHelp`. Used when the
user asks for help via the keybinding or the context menu entry.

### `diagnosticsVersion` (readonly `number`)

A counter that is incremented every time the set of stored diagnostics changes
(push, remove, clear, set-active). It can be used to detect when the diagnostics
have been updated.