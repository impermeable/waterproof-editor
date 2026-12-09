// AI-generated, might encode existing buggy behaviour.
import { expect } from "@jest/globals";
import { CompletionResult } from "@codemirror/autocomplete";
import { dynamicCompletions } from "../src/codeview/dynamic-completions";
import { CH3_NAMES, defined } from "./completion-fixtures";

// Which text a completion of a defined name replaces, and which names it
// offers. What the student sees is tested in `completions.test.ts`.

const labels = (r: CompletionResult | null) => r?.options.map((o) => o.label);

describe("dynamicCompletions", () => {
  /** Completions with the cursor at the end of `lineBefore`, on the first line. */
  const complete = (lineBefore: string, explicit = false) =>
    dynamicCompletions(lineBefore, lineBefore.length, explicit, CH3_NAMES);

  test("completes the whole identifier before the cursor", () => {
    expect(complete("By (lt_l")?.from).toBe("By (".length);
    expect(complete("lt_le_incl")?.from).toBe(0);
  });

  test("identifiers may contain unicode letters, digits and primes", () => {
    expect(complete("apply x'")?.from).toBe("apply ".length);
    expect(complete("apply αβ2")?.from).toBe("apply ".length);
    expect(complete("apply 𝔽_x")?.from).toBe("apply ".length);
  });

  test("does not include a backslash or brackets in the identifier", () => {
    expect(complete("\\al")?.from).toBe(1);
    expect(complete("(f(x")?.from).toBe("(f(".length);
  });

  test("opens without a word before the cursor only on request", () => {
    expect(complete("By (")).toBeNull();
    expect(complete("By (", true)?.from).toBe("By (".length);
    expect(labels(complete("By (", true))).toEqual(
      CH3_NAMES.map((c) => c.label),
    );
  });

  test("completes a name with spaces from its first words", () => {
    const result = complete("By positivity of d");
    expect(result?.from).toBe("By ".length);
    expect(labels(result)).toEqual(["positivity of dist_Y", "positivity of d"]);
  });

  test("offers names with spaces right after a space", () => {
    expect(labels(complete("By injectivity "))).toEqual(["injectivity of f"]);
    expect(labels(complete("By the "))).toEqual([
      "the triangle inequality for dist_Y",
      "the triangle inequality for d",
      "the definition of d",
    ]);
  });

  test("prefers the longest typed prefix of a name with spaces", () => {
    const result = complete("By the triangle inequality for d");
    expect(result?.from).toBe("By ".length);
    expect(labels(result)).toEqual([
      "the triangle inequality for dist_Y",
      "the triangle inequality for d",
    ]);
  });

  test("names with spaces only start at a word boundary", () => {
    // `xpositivity of` is not the start of `positivity of ...`.
    const result = complete("By xpositivity of");
    expect(result?.from).toBe("By xpositivity ".length);
    expect(labels(result)).toEqual(CH3_NAMES.map((c) => c.label));
  });

  test("falls back to the last word when no name with spaces matches", () => {
    const result = complete("It holds that (d");
    expect(result?.from).toBe("It holds that (".length);
    expect(labels(result)).toEqual(CH3_NAMES.map((c) => c.label));
  });

  test("offers nothing for a name that is already complete", () => {
    expect(complete("By (definition_d")).toBeNull();
    expect(complete("By the definition of d")).toBeNull();
    // `d` is complete, but also the start of other names.
    expect(complete("By (d")).not.toBeNull();
    // On request, it is offered anyway.
    expect(complete("By (definition_d", true)).not.toBeNull();
  });

  test("works without any names that contain spaces", () => {
    const result = dynamicCompletions("apply lt_l", 10, false, [defined("x")]);
    expect(result?.from).toBe("apply ".length);
  });
});
