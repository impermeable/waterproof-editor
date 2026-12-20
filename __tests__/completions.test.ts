/**
 * @jest-environment jsdom
 */
// AI-generated, might encode existing buggy behaviour.
import { expect } from "@jest/globals";
import {
  askForCompletions,
  FAST_KEY_MS,
  mountCell,
  popup,
  press,
  selectInPopup,
  SLOW_KEY_MS,
  typeKeys,
  unmountEditors,
} from "./completion-harness";
import {
  CH3_NAMES,
  defined,
  PROOF_STEPS,
  SYMBOLS,
} from "./completion-fixtures";

// What a student sees when typing in a code cell with completions: proof
// steps, `\` symbols, and names defined in the document.

jest.mock("prosemirror-dev-tools", () => ({ applyDevTools: () => {} }));

beforeAll(() => {
  // jsdom does not implement layout, which CodeMirror's tooltips ask for.
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
});
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  unmountEditors();
  jest.useRealTimers();
});

describe("space", () => {
  const completions = {
    proofSteps: PROOF_STEPS,
    symbols: SYMBOLS,
    documentNames: [defined("x_le_y"), defined("alpha_pos")],
  };

  test("turns a symbol command into its symbol", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "\\alph b");
    expect(text()).toBe("α b");
  });

  test("turns a symbol command into its symbol when space follows its last letter right away", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "\\alp");

    await typeKeys(cm, "h b", FAST_KEY_MS);

    expect(text()).toBe("α b");
  });

  test("prefers the symbol command that was typed exactly", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "a \\to b");
    expect(text()).toBe("a → b");
  });

  test("does not accept a defined name", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "rewrite (x");
    expect(popup(cm)).toContain("x_le_y");

    await typeKeys(cm, " y");

    expect(text()).toBe("rewrite (x y");
  });

  test("does not accept a defined name selected among symbols", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "\\al");
    selectInPopup(cm, "alpha_pos");

    await typeKeys(cm, " ");

    expect(text()).toBe("\\al ");
  });

  test("does not accept a proof step", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "We con");
    expect(popup(cm)).toContain("We conclude that (*statement*).");

    await typeKeys(cm, " ");

    expect(text()).toBe("We con ");
  });

  test("does not accept a defined name when space follows its last letter right away", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "rewrite (x");
    expect(popup(cm)).toContain("x_le_y");

    await typeKeys(cm, "_ y", FAST_KEY_MS);

    expect(text()).toBe("rewrite (x_ y");
  });

  test("does not accept a proof step when space follows its last letter right away", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "We con");
    expect(popup(cm)).toContain("We conclude that (*statement*).");

    await typeKeys(cm, "c ", FAST_KEY_MS);

    expect(text()).toBe("We conc ");
  });
});

describe("Tab and Enter", () => {
  const completions = {
    proofSteps: PROOF_STEPS,
    symbols: SYMBOLS,
    documentNames: [defined("le_refl_R"), defined("lt_le_incl_R")],
  };
  const line = "By () we conclude that (x ≤ y).";
  const inBrackets = "By (".length;

  test.each([
    ["slowly", SLOW_KEY_MS],
    ["fast", FAST_KEY_MS],
  ])(
    "Tab completes a partially typed name, typed %s",
    async (_speed, msPerKey) => {
      const { cm, text } = mountCell(completions, line, inBrackets);
      await typeKeys(cm, "lt_l", msPerKey);
      expect(popup(cm)).toEqual(["lt_le_incl_R"]);

      press(cm, "Tab");

      expect(text()).toBe("By (lt_le_incl_R) we conclude that (x ≤ y).");
    },
  );

  test("Tab completes a symbol command right after its last letter", async () => {
    const { cm, text } = mountCell(completions, "x = ", 4);
    await typeKeys(cm, "\\alp");
    expect(popup(cm)).toContain("\\alpha");
    cm.dispatch(cm.state.replaceSelection("h"), { userEvent: "input.type" });
    press(cm, "Tab");
    expect(text()).toBe("x = α");
  });

  test("Enter completes a name chosen after asking for completions (Ctrl+Space)", async () => {
    const { cm, text } = mountCell(
      completions,
      "By (lt_l) we conclude that.",
      "By (lt_l".length,
    );
    await askForCompletions(cm);
    // TODO: This is probably wrong behaviour: Ctrl+Space also offers every
    // `\` symbol, ranked before the name, so Tab would insert `α` here.
    selectInPopup(cm, "lt_le_incl_R");

    press(cm, "Enter");

    expect(text()).toBe("By (lt_le_incl_R) we conclude that.");
  });

  test("Lean-style names with subscripts and primes are completed whole", async () => {
    const { cm, text } = mountCell({
      documentNames: [defined("h₁_pos"), defined("add_comm'")],
    });
    await typeKeys(cm, "exact add_c", FAST_KEY_MS);
    press(cm, "Tab");
    await typeKeys(cm, " h₁_", FAST_KEY_MS);
    press(cm, "Tab");

    expect(text()).toBe("exact add_comm' h₁_pos");
  });

  test("in a proof step template, Tab completes a name and then moves to the next hole", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "By");
    selectInPopup(
      cm,
      "By ((*lemma or assumption*)) it holds that (*statement*).",
    );
    press(cm, "Enter");
    await typeKeys(cm, "lt_l");
    press(cm, "Tab"); // completes the name
    press(cm, "Tab"); // moves to the statement
    await typeKeys(cm, "x ≤ y");

    expect(text()).toBe("By (lt_le_incl_R) it holds that x ≤ y.");
  });
});

describe("names with spaces", () => {
  const completions = {
    proofSteps: PROOF_STEPS,
    symbols: SYMBOLS,
    documentNames: CH3_NAMES,
  };

  test("are completed after several of their words", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "By the triangle inequality for di");
    expect(popup(cm)).toEqual(["the triangle inequality for dist_Y"]);

    press(cm, "Tab");

    expect(text()).toBe("By the triangle inequality for dist_Y");
  });

  test("are offered right after a space", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "By injectivity ");
    expect(popup(cm)).toEqual(["injectivity of f"]);

    press(cm, "Tab");

    expect(text()).toBe("By injectivity of f");
  });

  test("are no longer offered once the text differs from them", async () => {
    const { cm } = mountCell(completions);
    await typeKeys(cm, "By positivity of x");
    expect(popup(cm).filter((label) => label.includes(" "))).toEqual([]);
  });
});

describe("continuing a proof step after its first hole", () => {
  const completions = {
    proofSteps: PROOF_STEPS,
    symbols: SYMBOLS,
    documentNames: CH3_NAMES,
  };
  const continuation = "… it holds that (*statement*).";
  const withLabel = "… it holds that (*statement*) as ((*label*)).";

  test("is offered again after completing a name, and keeps that name", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "By pos");
    selectInPopup(cm, "positivity of dist_Y");
    press(cm, "Tab");
    await typeKeys(cm, "");
    expect(text()).toBe("By positivity of dist_Y");
    expect(popup(cm)).toEqual([continuation, withLabel]);

    press(cm, "Tab");
    await typeKeys(cm, "dist_Y(f(x), f(y)) ≥ 0");

    expect(text()).toBe(
      "By positivity of dist_Y it holds that dist_Y(f(x), f(y)) ≥ 0.",
    );
  });

  test("is offered again after a later hole, and keeps what was typed", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "By positivity of dist_Y it holds that d(x, y) ≥ 0 a");
    expect(popup(cm)).toEqual(["… as ((*label*))."]);

    press(cm, "Tab");
    await typeKeys(cm, "i");

    expect(text()).toBe(
      "By positivity of dist_Y it holds that d(x, y) ≥ 0 as (i).",
    );
  });

  test("Tab moves through the holes of an accepted continuation", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "By positivity of dist_Y ");
    selectInPopup(cm, withLabel);
    press(cm, "Tab");
    await typeKeys(cm, "x = y");
    press(cm, "Tab"); // moves to the label
    await typeKeys(cm, "i");

    expect(text()).toBe("By positivity of dist_Y it holds that x = y as (i).");
  });

  test("offers the label after a statement of a plain continuation", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "By positivity of dist_Y ");
    press(cm, "Tab"); // accepts `… it holds that (*statement*).`
    await typeKeys(cm, "x = y a");
    expect(popup(cm)).toEqual(["… as ((*label*))."]);

    press(cm, "Tab");
    await typeKeys(cm, "i");

    expect(text()).toBe("By positivity of dist_Y it holds that x = y as (i).");
  });

  test("is not offered at every space in a statement", async () => {
    const { cm } = mountCell(completions);
    await typeKeys(cm, "By positivity of dist_Y it holds that x < y ");
    expect(popup(cm)).toEqual([]);
  });

  test("is offered again after completing a name, also when the names were sent again while typing", async () => {
    const { cm, editor, text } = mountCell(completions);
    await typeKeys(cm, "By pos");
    // waterproof-vscode sends the names again after every edit.
    editor.handleCompletions(CH3_NAMES.map((name) => ({ ...name })));
    selectInPopup(cm, "positivity of dist_Y");

    press(cm, "Tab");
    await typeKeys(cm, "");

    expect(text()).toBe("By positivity of dist_Y");
    expect(popup(cm)).toEqual([continuation, withLabel]);
  });

  test("is offered after typing a complete name and a space", async () => {
    const { cm } = mountCell(completions);
    await typeKeys(cm, "By positivity of dist_Y ");
    expect(popup(cm)).toContain(continuation);
  });

  test("keeps the start of the next words that were typed", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "By positivity of dist_Y it ho");
    expect(popup(cm)).toEqual([continuation, withLabel]);

    press(cm, "Tab");

    expect(text()).toBe("By positivity of dist_Y it holds that 0 = 0.");
  });

  test("works for `Since`, after a bullet", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "- Since x < y it");
    press(cm, "Tab");
    expect(text()).toBe("- Since x < y it holds that 0 = 0.");
  });

  test("works for a reason in brackets", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "By (positivity of d) ");
    press(cm, "Tab");
    expect(text()).toBe("By (positivity of d) it holds that 0 = 0.");
  });

  test("is not offered while a name is still being typed", async () => {
    const { cm } = mountCell(completions);
    await typeKeys(cm, "By positivity ");
    expect(popup(cm)).not.toContain(continuation);
  });

  test("is not offered inside a proof step template", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "By");
    selectInPopup(
      cm,
      "By ((*lemma or assumption*)) it holds that (*statement*).",
    );
    press(cm, "Enter");
    await typeKeys(cm, "injectivity of f");
    expect(popup(cm)).not.toContain(continuation);

    press(cm, "Tab"); // moves to the statement
    await typeKeys(cm, "x = y");
    expect(text()).toBe("By (injectivity of f) it holds that x = y.");
  });
});

describe("continuing a proof step whose first hole is a single word", () => {
  const completions = {
    proofSteps: PROOF_STEPS,
    symbols: SYMBOLS,
    documentNames: CH3_NAMES,
  };

  test("offers the variants after `Take x `, and keeps the name", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "Take ε ");
    expect(popup(cm)).toEqual(["… : (*type*).", "… > (*number*)."]);

    selectInPopup(cm, "… > (*number*).");
    press(cm, "Tab");
    await typeKeys(cm, "1");

    expect(text()).toBe("Take ε > 1.");
  });

  test("continues after the symbol and the next hole", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "Use x := 5 i");
    // Names starting with `i` are offered too.
    expect(popup(cm)).toContain("… in ((*label*)).");

    selectInPopup(cm, "… in ((*label*)).");
    press(cm, "Tab");
    await typeKeys(cm, "h");

    expect(text()).toBe("Use x := 5 in (h).");
  });
});

// The popup opens with nothing selected, so Enter at the end of a line starts a
// new line, also when the popup offers something.
describe("Enter", () => {
  const completions = {
    proofSteps: PROOF_STEPS,
    symbols: SYMBOLS,
    documentNames: [...CH3_NAMES, defined("bound_pos")],
  };

  test.each([
    ["a proof step", "We conclude that"],
    ["a defined name", "  & d(x, y) = b"],
    ["the rest of a proof step", "By the definition of d"],
    ["the rest of a proof step", "By positivity of dist_Y it holds that"],
  ])(
    "starts a new line while the popup offers %s: %j",
    async (_offered, line) => {
      const { cm, text } = mountCell(completions);
      await typeKeys(cm, line);
      expect(popup(cm)).not.toEqual([]);

      press(cm, "Enter");

      // (The new line may be indented like the line before.)
      const [first, second] = text().split("\n");
      expect(first).toBe(line);
      expect(second.trim()).toBe("");
    },
  );

  test("accepts an entry picked with the arrow keys", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "By the definition of d");
    press(cm, "ArrowDown");

    press(cm, "Enter");

    expect(text()).toBe("By the definition of d it holds that 0 = 0.");
  });

  test("Tab accepts the first entry without picking one", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "By the definition of d");

    press(cm, "Tab");

    expect(text()).toBe("By the definition of d it holds that 0 = 0.");
  });
});

// The sentences that `ch3_metric_spaces.mv` asks students to write must stay
// as typed, at any typing speed.
describe("typing the exercise sheet ch3_metric_spaces.mv", () => {
  const completions = {
    proofSteps: PROOF_STEPS,
    symbols: SYMBOLS,
    documentNames: CH3_NAMES,
  };
  const sentences = [
    "By positivity of dist_Y it holds that",
    "By the triangle inequality for dist_Y it holds that",
    "By injectivity of f it holds that",
    "By the definition of d it holds that",
    "By symmetry of dist_Y we conclude that",
    "It holds that (dist_Y(f(x), f(y)) ≥ 0).",
    "Either (a = b) or (a = c).",
  ];

  test.each(
    sentences.flatMap((s) => [
      [s, "slowly", SLOW_KEY_MS],
      [s, "fast", FAST_KEY_MS],
    ]),
  )("%j typed %s stays as typed", async (sentence, _speed, msPerKey) => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, sentence as string, msPerKey as number);
    expect(text()).toBe(sentence);
  });

  test("`\\not-equal` followed by a space gives ≠, as the sheet's hint suggests", async () => {
    const { cm, text } = mountCell(completions);
    await typeKeys(cm, "Either (a = b) or (a \\not-equal b).");
    expect(text()).toBe("Either (a = b) or (a ≠ b).");
  });
});
