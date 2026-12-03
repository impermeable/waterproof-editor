// AI-generated, might encode existing buggy behaviour.
import {
  Completion,
  CompletionResult,
  snippetCompletion,
} from "@codemirror/autocomplete";

/**
 * A proof step, split at its holes so it can be continued after any of them.
 * For the template `By (${i}) it holds that ${0 = 0} as (${ii}).${}`:
 * lead `By `, and after the holes the words `it holds that`, `as` and `.`.
 */
export type ProofStepShape = {
  /** Literal text before the first hole, without a trailing bracket. */
  lead: string;
  /** What comes after each hole, in order. */
  afterHoles: AfterHole[];
};

type AfterHole = {
  /** The literal text right after the hole, without brackets (`as`, `.`). */
  next: string;
  /** Snippet template of everything after the hole. */
  rest: string;
  /** Shown in the popup, e.g. `… it holds that (*statement*).` */
  label: string;
};

/** A hole in a CodeMirror snippet template: `${...}` or `#{...}`. */
const HOLE = /[$#]\{[^}]*\}/g;
/** The hole that only marks where the cursor ends: `${}`. */
const END_HOLE = /[$#]\{\}/g;
/** A placeholder in a proof step label: `(*...*)`. */
const PLACEHOLDER = /\(\*.*?\*\)/g;

/** Text after a hole, without the bracket closing it. */
const afterBracket = (text: string) => text.replace(/^\s*\)/, "").trimStart();
const startsWithWord = (text: string) => /^\p{L}/u.test(text);

/**
 * Splits proof steps with a `template` at their holes (snippet completions keep
 * the template of the proof step they were made from). Proof steps that do not
 * start with words, or have no holes, are left out.
 */
export function shapesOf(proofSteps: readonly Completion[]): ProofStepShape[] {
  const result: ProofStepShape[] = [];
  for (const step of proofSteps) {
    const template = (step as Completion & { template?: string }).template;
    if (!template) continue;
    const holes = [...template.matchAll(HOLE)].filter(
      (h) => !/^[$#]\{\}$/.test(h[0]),
    );
    if (holes.length === 0) continue;

    const lead = template.slice(0, holes[0].index).replace(/\(\s*$/, "");
    if (!startsWithWord(lead)) continue;

    const afterHoles = holes.map((hole, k) => {
      const end = hole.index! + hole[0].length;
      const rest = afterBracket(template.slice(end));
      const literal = template
        .slice(end, holes[k + 1]?.index ?? template.length)
        .replace(END_HOLE, "")
        .trim()
        .replace(/^\)\s*/, "");
      // Without the bracket opening the next hole (a regular expression like
      // `/\s*\($/` would take quadratic time).
      const next = literal.endsWith("(")
        ? literal.slice(0, -1).trimEnd()
        : literal;
      return { next, rest, label: `… ${restLabel(step.label, k, rest, next)}` };
    });
    result.push({ lead, afterHoles });
  }
  return result;
}

/**
 * How the rest of a proof step after hole `k` is shown: the rest of its label
 * after the matching placeholder, if that continues with the same words as the
 * template (labels are hand-written and do not always match), or else the rest
 * of the template.
 */
function restLabel(label: string, k: number, rest: string, next: string) {
  const placeholder = [...label.matchAll(PLACEHOLDER)][k];
  if (placeholder) {
    const fromLabel = afterBracket(
      label.slice(placeholder.index! + placeholder[0].length),
    );
    if (fromLabel.startsWith(next)) return fromLabel;
  }
  return rest.replace(END_HOLE, "").replace(HOLE, "…");
}

/** Indentation and an optional bullet or focus brace at the start of a line. */
const LINE_START = /^\s*(?:(?:\*+|\++|-+|·|◆|\{)\s+)?/u;
const IDENT_CHAR = /[\p{L}\p{N}_']/u;
const IDENT_WORD = /^[\p{L}\p{N}_']+/u;

/**
 * Offers the rest of the proof step being typed on the current line, after
 * the hole the cursor is in: e.g. `it holds that ...` after
 * `By positivity of dist_Y`, or `as (...)` after
 * `By positivity of dist_Y it holds that d(x, y) ≥ 0 a`.
 *
 * The rest is offered once the hole seems complete: when it is exactly a known
 * name, when it is a single word followed by a space (and not the start of a
 * longer name), or when the student started typing the words that come after
 * it (`... it ho`). After a first hole that is a single word, the rest is also
 * offered when it starts with a symbol: `: ℝ.` and `> 0.` after `Take x `.
 * Accepting it inserts only what comes next, keeping what was typed.
 *
 * @param lineBefore text on the line before the cursor
 * @param lineAfter text on the line after the cursor (at most a final `.`)
 * @param pos document position of the cursor
 * @param names the names defined in the document
 */
export function proofStepContinuations(
  lineBefore: string,
  lineAfter: string,
  pos: number,
  shapes: readonly ProofStepShape[],
  names: readonly string[],
): CompletionResult | null {
  // Only at the end of a sentence, so not inside a template that is being
  // filled in. A final `.` after the cursor is replaced by the rest.
  if (!/^[\s.]*$/.test(lineAfter)) return null;
  const start = LINE_START.exec(lineBefore)![0].length;
  const sentence = lineBefore.slice(start);

  const options: Completion[] = [];
  const labels = new Set<string>();
  let from = pos;
  for (const shape of shapes) {
    if (!sentence.startsWith(shape.lead)) continue;
    const offer = continuation(sentence.slice(shape.lead.length), shape, names);
    if (!offer || labels.has(offer.after.label)) continue;

    // All options of one result share `from`; prefer the longest typed part.
    const at = pos - offer.typedNext.length;
    if (options.length > 0 && at !== from) {
      if (at > from) continue;
      options.length = 0;
      labels.clear();
    }
    from = at;
    labels.add(offer.after.label);
    options.push(
      snippetCompletion(offer.space + offer.after.rest, {
        label: offer.after.label,
        detail: "proof step",
        type: "type",
      }),
    );
  }
  if (options.length === 0) return null;
  return { from, to: pos + lineAfter.length, options, filter: false };
}

/** What to offer after a hole: its rest, replacing the `typedNext` part. */
type Offer = { after: AfterHole; typedNext: string; space: string };
/** The text after a filled-in hole (go on to the next hole), or an offer. */
type Step = { rest: string } | Offer | null;

/**
 * Finds the hole of `shape` that `text` (the sentence after the lead) ends in,
 * and what to offer after it, if anything.
 */
function continuation(
  text: string,
  shape: ProofStepShape,
  names: readonly string[],
): Offer | null {
  let rest = text;
  for (const [k, after] of shape.afterHoles.entries()) {
    const step = startsWithWord(after.next)
      ? afterWords(rest, after, names)
      : afterSymbol(rest, after, k, shape.afterHoles.length, names);
    if (step === null || "after" in step) return step;
    rest = step.rest;
  }
  return null;
}

/** A step for a hole followed by words, like `it holds that`. */
function afterWords(
  rest: string,
  after: AfterHole,
  names: readonly string[],
): Step {
  const end = endOfWords(rest, after.next);
  if (end !== undefined) return { rest: rest.slice(end) }; // filled in

  // The cursor is in this hole; the words after it may be partly typed.
  const typedNext = startOfNext(rest, after.next);
  const hole = rest.slice(0, rest.length - typedNext.length);
  if (!holeIsComplete(hole, typedNext, names)) return null;
  const space = typedNext === "" && !/\s$/.test(hole) ? " " : "";
  return { after, typedNext, space };
}

/**
 * Whether the hole the cursor is in seems complete: when the words after it
 * were started, when it is exactly a known name, or when it is a single word
 * followed by a space (like a lemma that is not defined in the document) that
 * does not start a longer name. Statements with spaces don't count, so the
 * popup does not show at every space in them.
 */
function holeIsComplete(
  hole: string,
  typedNext: string,
  names: readonly string[],
): boolean {
  const content = hole.trim().replace(/^\((.*)\)$/, "$1");
  if (content === "") return false;
  if (typedNext !== "" || names.includes(content)) return true;
  return (
    /\s$/.test(hole) &&
    !/\s/.test(content) &&
    !names.some((n) => n.startsWith(content + " "))
  );
}

/**
 * A step for hole `k` (of `count`) followed by a symbol, like `:` or `:=`.
 * Symbols can't be told apart from the contents of a hole, except after a
 * first hole that is a single word (`Take x : ℝ`). Not for the end of the
 * step, like the final `.`: there is nothing to offer before it.
 */
function afterSymbol(
  rest: string,
  after: AfterHole,
  k: number,
  count: number,
  names: readonly string[],
): Step {
  if (k > 0 || k === count - 1 || !/\S/.test(after.next)) return null;
  const symbol = afterFirstWord(rest, after.next, names);
  if (symbol === null) return null;
  if (typeof symbol === "number") return { rest: rest.slice(symbol) };
  return { after, typedNext: symbol, space: "" };
}

/**
 * For a first hole that is a single word, followed by the symbol `next`
 * (`Take x : ℝ`): where the symbol ends, if it is there with more text after
 * it; or the part of the symbol that was typed ("" right after the word and a
 * space) to offer the rest from; or null when neither applies.
 */
function afterFirstWord(
  text: string,
  next: string,
  names: readonly string[],
): number | string | null {
  const word = IDENT_WORD.exec(text)?.[0];
  if (!word) return null;
  const gap = /^\s*/u.exec(text.slice(word.length))![0];
  const tail = text.slice(word.length + gap.length);

  if (tail.startsWith(next) && tail.length > next.length) {
    return word.length + gap.length + next.length;
  }
  if (tail === "") {
    // Right after the word: only once it is followed by a space, and is not
    // the start of a longer name.
    const done = gap !== "" && !names.some((n) => n.startsWith(word + " "));
    return done ? "" : null;
  }
  return next.startsWith(tail) ? tail : null;
}

/**
 * Where `words` end in `text`, if they occur there as whole words after some
 * text of the hole before them, and are followed by more text.
 */
function endOfWords(text: string, words: string): number | undefined {
  for (let i = 1; i + words.length < text.length; i++) {
    if (!/[\s)]/.test(text[i - 1]) || !text.startsWith(words, i)) continue;
    if (text.slice(0, i).trim() === "") continue;
    if (IDENT_CHAR.test(text[i + words.length])) continue;
    return i + words.length;
  }
  return undefined;
}

/**
 * The longest suffix of `text` that starts at a word and is a non-empty prefix
 * of `next`, or "" when there is none.
 */
function startOfNext(text: string, next: string): string {
  for (let i = 1; i < text.length; i++) {
    if (!/[\s)]/.test(text[i - 1]) || /\s/.test(text[i])) continue;
    const suffix = text.slice(i);
    if (next.startsWith(suffix)) return suffix;
  }
  return "";
}
