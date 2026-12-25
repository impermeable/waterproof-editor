// AI-generated, might encode existing buggy behaviour.
/**
 * Harness for behaviour tests of completions: mounts a real
 * {@linkcode WaterproofEditor} with one editable code cell, and types into it
 * one key at a time like a user.
 *
 * Test files using it need the jsdom environment and fake timers, and must
 * mock `prosemirror-dev-tools`:
 *
 *     jest.mock("prosemirror-dev-tools", () => ({ applyDevTools: () => {} }));
 *     beforeEach(() => jest.useFakeTimers());
 *     afterEach(() => { unmountEditors(); jest.useRealTimers(); });
 */
import { EditorView as CodeMirror } from "@codemirror/view";
import {
  Completion,
  currentCompletions,
  selectedCompletionIndex,
} from "@codemirror/autocomplete";
import { WaterproofEditor } from "../src/editor";
import {
  ThemeStyle,
  WaterproofCompletion,
  WaterproofEditorConfig,
  WaterproofSymbol,
} from "../src/api";
import { configuration, parse } from "../src/markdown-defaults";

// Typing speeds, relative to CodeMirror's defaults: completions are looked up
// once typing pauses for 100ms (`activateOnTypingDelay`), and the popup ignores
// Tab/Enter in the first 75ms after it opens (`interactionDelay`).

/** Slow enough that the popup opens after the first key of a word. */
export const SLOW_KEY_MS = 150;
/** Fast enough that a whole word is typed before the popup opens. */
export const FAST_KEY_MS = 30;
/** Pause after typing, so the popup is open and accepts keys. */
const SETTLE_MS = 300;

/** Waterproof document with one code cell in an input area (so students can edit it). */
export const inputCell = (text: string) =>
  `<input-area>\n\`\`\`coq\n${text}\n\`\`\`\n</input-area>\n`;

export type Completions = {
  /** Proof steps (`completions` in the editor config). */
  proofSteps?: WaterproofCompletion[];
  /** `\` symbols (`symbols` in the editor config). */
  symbols?: WaterproofSymbol[];
  /** Names defined in the document, as sent by the language server. */
  documentNames?: Completion[];
};

export type MountedCell = {
  editor: WaterproofEditor;
  cm: CodeMirror;
  /** The text of the code cell, read back from the serialized document. */
  text: () => string;
};

const mounted: HTMLElement[] = [];

/**
 * Per code cell: sends the names defined in the document to the editor again,
 * as new objects, like waterproof-vscode does after every edit.
 */
const resendNames = new WeakMap<CodeMirror, () => void>();

/**
 * Mounts an editor whose only code cell contains `text`, with the cursor at
 * `cursor` (default: the end).
 * Mount at most one editor per test: a second one in the same document fails
 * (the editor's progress bar is not made for that).
 */
export function mountCell(
  completions: Completions,
  text = "",
  cursor = text.length,
): MountedCell {
  //@ts-expect-error Exposes sufficient API for the tests to work
  global.IntersectionObserver = jest.fn(() => ({
    observe: jest.fn(),
    unobserve: jest.fn(),
    disconnect: jest.fn(),
  }));

  // Like `editor.applyEdit.integration.test.ts`: these need a real layout.
  jest
    //@ts-expect-error private method
    .spyOn(WaterproofEditor.prototype, "informCodemirrorViews")
    .mockImplementation();
  jest.spyOn(console, "log").mockImplementation(); // debug output

  const config: WaterproofEditorConfig = {
    api: {
      applyStepError: () => {},
      cursorChange: () => {},
      documentChange: () => {},
      editorReady: () => {},
      executeCommand: () => {},
      executeHelp: () => {},
      viewportHint: () => {},
    },
    completions: completions.proofSteps ?? [],
    symbols: completions.symbols ?? [],
    documentConstructor: (doc) => parse(doc, { language: "coq" }),
    tagConfiguration: configuration("coq"),
    templates: {
      example: "",
      exercise: { statement: "", closing: "" },
      containerOpenTag: "",
    },
    sendViewPortHints: false,
    initialValues: {
      showLineNrs: false,
      showMenuItems: false,
      teacherMode: false,
      themeStyle: ThemeStyle.Light,
    },
  };
  const element = document.createElement("div");
  document.body.appendChild(element);
  mounted.push(element);

  const editor = new WaterproofEditor(element, config);
  editor.init(inputCell(text));
  editor.handleCompletions(completions.documentNames ?? []);

  const content = element.querySelector<HTMLElement>(".cm-content");
  if (!content) throw new Error("The document has no code cell");
  const cm = CodeMirror.findFromDOM(content)!;
  cm.focus();
  cm.dispatch({ selection: { anchor: cursor } });

  const text_ = () => {
    const doc = editor.serializeDocument() ?? "";
    const match = /```coq\n([\s\S]*)\n```/.exec(doc);
    if (!match) throw new Error(`No code cell in ${JSON.stringify(doc)}`);
    return match[1];
  };
  const names = completions.documentNames ?? [];
  resendNames.set(cm, () =>
    editor.handleCompletions(names.map((name) => ({ ...name }))),
  );
  return { editor, cm, text: text_ };
}

/** Removes all mounted editors; call after each test. */
export function unmountEditors() {
  mounted.splice(0).forEach((element) => element.remove());
}

/** Presses `key` (a `KeyboardEvent.key`); returns whether a handler claimed it. */
export function press(
  cm: CodeMirror,
  key: string,
  modifiers: KeyboardEventInit = {},
): boolean {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...modifiers,
  });
  cm.contentDOM.dispatchEvent(event);
  return event.defaultPrevented;
}

/**
 * Types `text` at the cursor one key at a time. Like in a browser, a space is
 * first offered to the key handlers, and only inserted when none claims it.
 * After every key, the names defined in the document are sent again, like
 * waterproof-vscode does after every edit.
 * Afterwards, waits until any completion popup is open and accepts keys.
 */
export async function typeKeys(
  cm: CodeMirror,
  text: string,
  msPerKey = SLOW_KEY_MS,
) {
  for (const ch of text) {
    if (ch !== " " || !press(cm, " ")) {
      const { from, to } = cm.state.selection.main;
      cm.dispatch({
        changes: { from, to, insert: ch },
        selection: { anchor: from + ch.length },
        userEvent: "input.type",
      });
    }
    resendNames.get(cm)?.();
    await jest.advanceTimersByTimeAsync(msPerKey);
  }
  await jest.advanceTimersByTimeAsync(SETTLE_MS);
}

/** Asks for completions (Ctrl+Space) and waits until the popup accepts keys. */
export async function askForCompletions(cm: CodeMirror) {
  press(cm, " ", { ctrlKey: true });
  await jest.advanceTimersByTimeAsync(SETTLE_MS);
}

/** The labels in the completion popup, in the order shown (empty when closed). */
export const popup = (cm: CodeMirror) =>
  currentCompletions(cm.state).map((c) => c.label);

/** Moves the popup selection to `label` with the arrow keys, like a user. */
export function selectInPopup(cm: CodeMirror, label: string) {
  const index = popup(cm).indexOf(label);
  if (index < 0) throw new Error(`${label} is not in the popup`);
  // The popup opens with nothing selected; the first ArrowDown selects entry 0.
  const selected = selectedCompletionIndex(cm.state) ?? -1;
  for (let i = selected; i < index; i++) press(cm, "ArrowDown");
}
