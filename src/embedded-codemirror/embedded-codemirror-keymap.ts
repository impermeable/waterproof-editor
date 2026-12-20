import {
  cursorGroupLeft,
  selectGroupLeft,
  cursorLineBoundaryLeft,
  selectLineBoundaryLeft,
  cursorGroupRight,
  selectGroupRight,
  cursorLineBoundaryRight,
  selectLineBoundaryRight,
  cursorDocStart,
  selectDocStart,
  cursorPageUp,
  selectPageUp,
  cursorDocEnd,
  selectDocEnd,
  cursorPageDown,
  selectPageDown,
  cursorLineBoundaryBackward,
  selectLineBoundaryBackward,
  cursorLineBoundaryForward,
  selectLineBoundaryForward,
  insertNewlineAndIndent,
  deleteCharBackward,
  deleteCharForward,
  deleteGroupBackward,
  deleteGroupForward,
  cursorCharLeft,
  cursorCharRight,
  cursorLineDown,
  cursorLineUp,
  selectCharLeft,
  selectCharRight,
  selectLineDown,
  selectLineUp,
  selectAll,
  toggleComment,
  moveLineDown,
  moveLineUp,
} from "@codemirror/commands";
import { EditorView as CodeMirror, KeyBinding } from "@codemirror/view";
import { indentUnit } from "@codemirror/language";
import {
  EditorState,
  StateCommand,
  SelectionRange,
  ChangeSpec,
  Line,
  EditorSelection,
} from "@codemirror/state";
import {
  acceptCompletion,
  Completion,
  completionKeymap,
  completionStatus,
  currentCompletions,
  selectedCompletionIndex,
  setSelectedCompletion,
} from "@codemirror/autocomplete";

// The completion popup opens with nothing selected (`selectOnOpen: false`), so
// that Enter at the end of a line starts a new line instead of accepting a
// completion. Enter only accepts an entry picked with the arrow keys; Tab
// accepts the picked entry or else the first one.

/**
 * Accepts the selected completion, or else the first one.
 * While some completions are still being looked up (with status "pending"), a \ symbol
 * is accepted because no other source can offer a better match.
 *  */
export function acceptSelectedOrFirst(view: CodeMirror): boolean {
  if (completionStatus(view.state) === null) return false;
  if (currentCompletions(view.state).length === 0) return false;
  if (
    completionStatus(view.state) === "pending" &&
    !isSymbol(
      currentCompletions(view.state)[selectedCompletionIndex(view.state) ?? 0],
    )
  )
    return false;
  if (selectedCompletionIndex(view.state) === null) {
    view.dispatch({ effects: setSelectedCompletion(0) });
  }
  return acceptCompletion(view);
}

/**
 * Checks whether a completion is a \ symbol
 */
function isSymbol(completion: Completion | undefined): boolean {
  return completion?.commitCharacters?.includes(" ") ?? false;
}

/**
 * Space commits a `\` symbol (like `\alpha` to α) when nothing is selected
 * and the first completion is a symbol. (When a symbol is selected, its
 * `commitCharacters` take care of that.) Always lets the space be typed.
 */
function commitFirstSymbolOnSpace(view: CodeMirror): boolean {
  if (
    selectedCompletionIndex(view.state) === null &&
    currentCompletions(view.state)[0]?.commitCharacters?.includes(" ")
  ) {
    acceptSelectedOrFirst(view);
  }
  return false;
}

function changeFirstLine(
  state: EditorState,
  f: (line: Line, changes: ChangeSpec[], range: SelectionRange) => void,
) {
  return state.changeByRange((range) => {
    const changes: ChangeSpec[] = [];
    const line = state.doc.lineAt(range.from);
    f(line, changes, range);
    const changeSet = state.changes(changes);
    return {
      changes,
      range: EditorSelection.range(
        changeSet.mapPos(range.anchor, 1),
        changeSet.mapPos(range.head, 1),
      ),
    };
  });
}

export const indentMoreCustom: StateCommand = ({ state, dispatch }) => {
  if (state.readOnly) return false;
  dispatch(
    state.update(
      changeFirstLine(state, (line, changes) => {
        changes.push({ from: line.from, insert: state.facet(indentUnit) });
      }),
      { userEvent: "input.indent" },
    ),
  );
  return true;
};

/**
 * Filtered set of keybindings taken from
 * https://github.com/codemirror/commands/blob/e27916c9b09d2cedd7e0c9770bff04eeb3696e69/src/commands.ts#L878
 */
export const keybindings: KeyBinding[] = [
  ...completionKeymap,
  { key: "Space", run: commitFirstSymbolOnSpace },
  { key: "Mod-A", run: selectAll, preventDefault: true },
  {
    key: "ArrowLeft",
    run: cursorCharLeft,
    shift: selectCharLeft,
    preventDefault: true,
  },
  {
    key: "ArrowRight",
    run: cursorCharRight,
    shift: selectCharRight,
    preventDefault: true,
  },
  {
    key: "ArrowUp",
    run: cursorLineUp,
    shift: selectLineUp,
    preventDefault: true,
  },
  {
    key: "ArrowDown",
    run: cursorLineDown,
    shift: selectLineDown,
    preventDefault: true,
  },

  {
    key: "Mod-ArrowLeft",
    mac: "Alt-ArrowLeft",
    run: cursorGroupLeft,
    shift: selectGroupLeft,
    preventDefault: true,
  },
  {
    mac: "Cmd-ArrowLeft",
    run: cursorLineBoundaryLeft,
    shift: selectLineBoundaryLeft,
    preventDefault: true,
  },

  {
    key: "Mod-ArrowRight",
    mac: "Alt-ArrowRight",
    run: cursorGroupRight,
    shift: selectGroupRight,
    preventDefault: true,
  },
  {
    mac: "Cmd-ArrowRight",
    run: cursorLineBoundaryRight,
    shift: selectLineBoundaryRight,
    preventDefault: true,
  },

  { key: "PageUp", run: cursorPageUp, shift: selectPageUp },
  { key: "PageDown", run: cursorPageDown, shift: selectPageDown },

  {
    key: "Home",
    run: cursorLineBoundaryBackward,
    shift: selectLineBoundaryBackward,
    preventDefault: true,
  },
  { key: "Mod-Home", run: cursorDocStart, shift: selectDocStart },

  {
    key: "End",
    run: cursorLineBoundaryForward,
    shift: selectLineBoundaryForward,
    preventDefault: true,
  },
  { key: "Mod-End", run: cursorDocEnd, shift: selectDocEnd },

  { key: "Mod-/", run: toggleComment },

  { key: "Alt-ArrowDown", run: moveLineDown },
  { key: "Alt-ArrowUp", run: moveLineUp },

  { key: "Enter", run: insertNewlineAndIndent },

  { key: "Backspace", run: deleteCharBackward, shift: deleteCharBackward },
  { key: "Delete", run: deleteCharForward },
  { key: "Mod-Backspace", mac: "Alt-Backspace", run: deleteGroupBackward },
  { key: "Mod-Delete", mac: "Alt-Delete", run: deleteGroupForward },

  { key: "Mod-Delete", mac: "Alt-Delete", run: deleteGroupForward },
  {
    key: "Tab",
    run: (target) => {
      // If a completion popup is open, accept the selected or first entry.
      const status = completionStatus(target.state);
      if (status !== null) {
        return acceptSelectedOrFirst(target);
      }
      // if not, we fall back to the indent behaviour of the tab key
      return indentMoreCustom(target);
    },
  },
];
