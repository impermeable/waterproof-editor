// AI-generated, might encode existing buggy behaviour.
import {
  Completion,
  CompletionResult,
  snippetCompletion,
} from "@codemirror/autocomplete";

/**
 * The continuation of a proof step after its first hole, e.g. for the template
 * `By (${i}) it holds that ${0 = 0}.${}`:
 * lead `By `, next words `it holds that`, rest `it holds that ${0 = 0}.${}`.
 */
export type Continuation = {
  /** Literal text before the first hole, without a trailing bracket. */
  lead: string;
  /** Literal text right after the first hole, up to the next hole. */
  next: string;
  /** Snippet template of everything after the first hole. */
  rest: string;
  /** Shown in the popup, e.g. `… it holds that (*statement*).` */
  label: string;
};

/** A hole in a CodeMirror snippet template: `${...}` or `#{...}`. */
const HOLE = /[$#]\{[^}]*\}/;
/** A placeholder in a proof step label: `(*...*)`. */
const PLACEHOLDER = /\(\*.*?\*\)/;

/**
 * Derives the continuations of proof steps with a `template` (snippet
 * completions keep the template of the proof step they were made from).
 * Only proof steps that continue with words after their first hole get one,
 * like `By (...) it holds that ...` and `Since ... it holds that ...`.
 */
export function continuationsOf(
  proofSteps: readonly Completion[],
): Continuation[] {
  const result: Continuation[] = [];
  for (const step of proofSteps) {
    const template = (step as Completion & { template?: string }).template;
    if (!template) continue;
    const hole = HOLE.exec(template);
    if (!hole) continue;

    const lead = template.slice(0, hole.index).replace(/\(\s*$/, "");
    const rest = template
      .slice(hole.index + hole[0].length)
      .replace(/^\s*\)/, "")
      .trimStart();
    const next = rest.split(HOLE)[0].trimEnd();
    if (lead.trim() === "" || !/^\p{L}/u.test(next)) continue;

    result.push({
      lead,
      next,
      rest,
      label: `… ${restLabel(step.label, rest, next)}`,
    });
  }
  return result;
}

/**
 * How the rest of a proof step is shown: the rest of its label after the first
 * placeholder, if that continues with the same words as the template (labels
 * are hand-written and do not always match), or else the rest of the template.
 */
function restLabel(label: string, rest: string, next: string): string {
  const placeholder = PLACEHOLDER.exec(label);
  if (placeholder) {
    const fromLabel = label
      .slice(placeholder.index + placeholder[0].length)
      .replace(/^\s*\)/, "")
      .trimStart();
    if (fromLabel.startsWith(next)) return fromLabel;
  }
  return rest
    .replace(/[$#]\{\}/g, "")
    .replace(new RegExp(HOLE.source, "g"), "…");
}

/** Indentation and an optional bullet or focus brace at the start of a line. */
const LINE_START = /^\s*(?:(?:\*+|\++|-+|·|◆|\{)\s+)?/u;

/**
 * Offers the continuations of the proof step being typed on the current line,
 * e.g. `it holds that ...` after `By positivity of dist_Y`.
 *
 * They are offered once the first hole (the reason) seems complete: when it
 * is exactly a known name, when it is followed by a space and is not the start
 * of a longer name, or when the student started typing the words that come
 * after it (`... it ho`).
 * Accepting one inserts only what comes next, keeping what was typed.
 *
 * @param lineBefore text on the line before the cursor
 * @param lineAfter text on the line after the cursor
 * @param pos document position of the cursor
 * @param names the names defined in the document
 */
export function proofStepContinuations(
  lineBefore: string,
  lineAfter: string,
  pos: number,
  continuations: readonly Continuation[],
  names: readonly string[],
): CompletionResult | null {
  // Only at the end of a line, so not inside a template that is being filled.
  if (lineAfter.trim() !== "") return null;
  const start = LINE_START.exec(lineBefore)![0].length;
  const sentence = lineBefore.slice(start);

  const options: Completion[] = [];
  let from = pos;
  for (const c of continuations) {
    if (!sentence.startsWith(c.lead)) continue;
    const afterLead = sentence.slice(c.lead.length);

    // The start of the words after the hole that were already typed.
    const typedNext = startOfNext(afterLead, c.next);
    const hole = afterLead.slice(0, afterLead.length - typedNext.length);
    const reason = hole.trim().replace(/^\((.*)\)$/, "$1");
    if (reason === "") continue;

    const complete =
      typedNext !== "" ||
      names.includes(reason) ||
      (/\s$/.test(hole) && !names.some((n) => n.startsWith(reason + " ")));
    if (!complete) continue;

    // All options of one result share `from`; prefer the longest typed part.
    const at = pos - typedNext.length;
    if (options.length > 0 && at !== from) {
      if (at > from) continue;
      options.length = 0;
    }
    from = at;
    const space = typedNext === "" && !/\s$/.test(hole) ? " " : "";
    options.push(
      snippetCompletion(space + c.rest, {
        label: c.label,
        detail: "proof step",
        type: "type",
      }),
    );
  }
  if (options.length === 0) return null;
  return { from, options, filter: false };
}

/**
 * The longest suffix of `text` that starts at a word and is a non-empty prefix
 * of `next`, or "" when there is none.
 */
function startOfNext(text: string, next: string): string {
  for (let i = 1; i < text.length; i++) {
    if (!/\s/.test(text[i - 1]) || /\s/.test(text[i])) continue;
    const suffix = text.slice(i);
    if (next.startsWith(suffix)) return suffix;
  }
  return "";
}
