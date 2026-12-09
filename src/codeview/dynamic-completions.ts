// AI-generated, might encode existing buggy behaviour.
import { Completion, CompletionResult } from "@codemirror/autocomplete";

/** Characters of a (Rocq or Lean) identifier, including unicode letters and primes. */
export const IDENT_CHAR = /[\p{L}\p{N}_']/u;
const IDENT_ONLY = /^[\p{L}\p{N}_']*$/u;

/** How far back to look for the start of a name that contains spaces. */
const MAX_LOOKBACK = 100;

/**
 * Computes completions of names defined in the document (lemmas, definitions,
 * notations, ...), for the text `lineBefore` on the current line before the
 * cursor at document position `pos`.
 *
 * - A partially typed identifier is completed as a whole, so accepting a
 *   completion replaces all of it (not only its last character).
 * - Names that contain spaces, like the notation `positivity of dist_Y`, are
 *   also offered after their first word(s) have been typed: when the text
 *   before the cursor ends in a prefix of such a name that already contains a
 *   space, that whole prefix is completed.
 */
export function dynamicCompletions(
  lineBefore: string,
  pos: number,
  explicit: boolean,
  completions: readonly Completion[],
): CompletionResult | null {
  const multiWord = multiWordCompletions(lineBefore, pos, completions);
  if (multiWord) {
    return explicit || !completeAlready(lineBefore, multiWord, pos)
      ? multiWord
      : null;
  }

  const word = identifierBefore(lineBefore);
  // Without a word before the cursor, only open completions on request.
  if (!explicit && word.length === 0) return null;
  if (!explicit && isOnlyName(word, completions)) return null;
  return {
    from: pos - word.length,
    options: completions,
    // Re-check once the word is complete, to close a popup that would only
    // offer what is already there.
    validFor: (text: string) =>
      IDENT_ONLY.test(text) && !isOnlyName(text, completions),
  };
}

/**
 * Finds the longest text before the cursor that starts at a word boundary,
 * contains a space and is a prefix of one or more completions; returns those
 * completions to replace that text.
 */
function multiWordCompletions(
  lineBefore: string,
  pos: number,
  completions: readonly Completion[],
): CompletionResult | null {
  const withSpaces = completions.filter((c) => c.label.includes(" "));
  if (withSpaces.length === 0) return null;

  const start = Math.max(0, lineBefore.length - MAX_LOOKBACK);
  for (let i = start; i < lineBefore.length; i++) {
    if (i > 0 && IDENT_CHAR.test(lineBefore[i - 1])) continue; // not a word start
    const typed = lineBefore.slice(i);
    if (!typed.includes(" ")) break; // the rest is a single word
    const options = withSpaces.filter((c) => c.label.startsWith(typed));
    if (options.length > 0) {
      return {
        from: pos - typed.length,
        options,
        // Stay open while the text is still the start of one of these names.
        // (but not once it is complete, see `validFor` above).
        validFor: (text: string) =>
          options.some((c) => c.label.startsWith(text)) &&
          !isOnlyName(text, options),
      };
    }
  }
  return null;
}

/**
 * Whether `typed` is exactly a name, and no longer name starts with it: then a
 * popup would only offer what is already there.
 */
function isOnlyName(typed: string, completions: readonly Completion[]) {
  const longer = completions.filter((c) => c.label.startsWith(typed));
  return longer.length === 1 && longer[0].label === typed;
}

function completeAlready(
  lineBefore: string,
  result: CompletionResult,
  pos: number,
) {
  const typed = lineBefore.slice(lineBefore.length - (pos - result.from));
  return isOnlyName(typed, result.options);
}

/**
 * The identifier at the end of `text` ("" if none). A loop rather than a
 * regular expression like `/[\p{L}\p{N}_']+$/u`, which takes quadratic time.
 */
function identifierBefore(text: string): string {
  let start = text.length;
  while (start > 0) {
    // A character outside the basic plane (like 𝔽) takes two code units.
    const size = start > 1 && /[\uDC00-\uDFFF]/.test(text[start - 1]) ? 2 : 1;
    if (!IDENT_CHAR.test(text.slice(start - size, start))) break;
    start -= size;
  }
  return text.slice(start);
}
