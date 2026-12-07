## Using a WaterproofEditor instance in your own project

### Document constructor

The document constructor is responsible for bringing the input document (of type `string`) into a `WaterproofDocument` (see [below](#waterproofdocument)).

The `WaterproofDocument` serves as an intermediate representation of the input file. From this we construct a `WaterproofMapping` object (see [below](#waterproofmapping)) and the [ProseMirror](https://prosemirror.net/) document that is shown on the page.

#### Example document constructor

An example can be found in [the waterproof-vscode repository](https://github.com/impermeable/waterproof-vscode/blob/main/editor/src/document-construction/construct-document.ts). In `waterproof-vscode` we work with `.mv` files (Markdown files containing Rocq code, which use the `.v` file extension).

In our `.mv` constructor, parts surrounded by `<input-area>` and `</input-area>` are mapped to `InputAreaBlock`s, parts surrounded by `<hint title="{some title}">` and `</hint>` are mapped to `HintBlock`s, parts surrounded by ` ```coq ` and ` ``` ` are translated to `CodeBlock`s, etc.

### WaterproofDocument

It may be helpful to think of a WaterproofDocument in terms of the following "grammar":

```
WaterproofDocument  ::= (ContainerBlock | Block)+

Block               ::= HintBlock | InputAreaBlock | MarkdownBlock | CodeBlock | MathDisplayBlock | NewlineBlock

ContainerBlock      ::= Container of Block with a name.

InnerBlock          ::= MarkdownBlock | CodeBlock | MathDisplayBlock | NewlineBlock

HintBlock           ::= Container of InnerBlock+ with a title.
InputAreaBlock      ::= Container of InnerBlock+

MarkdownBlock       ::= A container with markdown content (supports inline LaTeX).
CodeBlock           ::= A container with code content.
MathDisplayBlock    ::= A container with LaTeX content that should be rendered in math display mode.
NewlineBlock        ::= A block that keeps track of significant newlines
```

The schema `WaterproofSchema` defined in [`src/schema/schema.ts`](../src/schema/schema.ts) follows from the above grammar.

### WaterproofEditorConfig

The `WaterproofEditorConfig` object is used to configure an `WaterproofEditor` instance. The user is required to supply:

- `documentConstructor`: a [document constructor](#document-constructor).
- `symbols`: symbol completions, completion starts when the `\` character is pressed and are used for notation symbols (in the style of LaTeX commands, like `\alpha` for `α`). The symbols cannot contain spaces, instead they are commited (inserted) on typing space.
- `completions`: language completions, in the case of `waterproof-vscode` used for entering "proof steps" (eg. `We take that ...`).
- `api`: an object specifying different callbacks that the editor uses to communicate to the containing process (in the case of `waterproof-vscode` this is used to communicate back to the vscode extension). See [below](#api-object) for more information.
- `tagConfiguration`: describes how the different parts of a document on disk are delimited (the open and close tags for markdown, code, hint, input, math, container and student-hidden cells, together with whether they require a newline). The editor uses these tags when generating edits and serializing the document, so they should match the tags produced by the document constructor.
- `templates`: the templates used by the menu bar's "insert example" and "insert exercise" commands. Contains an `example` template, an `exercise` template (split into `statement` and `closing`) and the `containerOpenTag` used when wrapping an exercise in a container.

The following fields are optional:

- `serializer`: the object used to translate the ProseMirror document back into text. When omitted, the editor creates a default serializer from the `tagConfiguration`.
- `markdownName`: the name of the markdown node view; this name is shown in the editor when editing markdown cells. Defaults to `"markdown"`.
- `toMarkdown`: a function that converts a different markup variant into Markdown, including converting inline math (e.g. the content between `$` and `$` in Markdown) into math-inline nodes. Defaults to a function that only wraps inline math.
- `disableMarkdownFeatures`: a list of Markdown features that should be disabled. Defaults to no disabled features.
- `menubarEntries`: custom entries that are added to the menu bar. Each entry has a `title`, `hoverText` and `callback`, and optionally an `isActive` predicate (called with the current editor state to determine whether the button should be enabled) and visibility controls (`teacherModeOnly` to only show the entry in teacher mode, `showByDefault` to show it even when menu items are hidden from students).
- `languageConfig`: the CodeMirror language support and light/dark highlight styles used by the code cells.
- `emptyCodePlaceholders`: the placeholder text shown when a code cell is empty, with separate texts for cells inside input areas (`inInput`) and cells not part of an input area (`general`). Defaults to `"Empty code cell"`.

#### Api object

- `executeCommand: (command: string, time: number) => void`: Used by the editor to execute a command in the document.
- `executeHelp: () => void`: Executed by the editor when the user asks for help via the keybinding or the context menu entry.
- `editorReady: () => void`: Used by the editor to communicate that it is ready.
- `documentChange: (change: DocChange | WrappingDocChange) => void`: The editor will call this function on every change that is made to the underlying document.
- `applyStepError: (errorMessage: string) => void`: Only ever used by the editor once an unrecoverable error has occured when mapping changes
- `cursorChange: (cursorPosition: number) => void`: Used by the editor to communicate the current cursor position, `cursorPosition` is an offset based position into the document.
- `viewportHint: (start: number, end: number) => void`: Fired by the editor when the viewport (the user visible part of the editor changes)
