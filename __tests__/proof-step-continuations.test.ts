// AI-generated, might encode existing buggy behaviour.
import { expect } from "@jest/globals";
import { snippetCompletion } from "@codemirror/autocomplete";
import {
  continuationsOf,
  proofStepContinuations,
} from "../src/codeview/proof-step-continuations";
import { CH3_NAMES, PROOF_STEPS } from "./completion-fixtures";

// Which continuations of a proof step are offered, and which text they
// replace. What the student sees is tested in `completions.test.ts`.

// Like code-plugin.ts, which turns proof steps into snippet completions.
const steps = PROOF_STEPS.map((p) => snippetCompletion(p.template, p));
const continuations = continuationsOf(steps);
const names = CH3_NAMES.map((c) => c.label);

const offer = (lineBefore: string, lineAfter = "") =>
  proofStepContinuations(
    lineBefore,
    lineAfter,
    lineBefore.length,
    continuations,
    names,
  );

describe("continuationsOf", () => {
  test("only proof steps that continue with words after their first hole", () => {
    expect(
      continuations.map(({ lead, next, label }) => ({ lead, next, label })),
    ).toEqual([
      {
        lead: "By ",
        next: "it holds that",
        label: "… it holds that (*statement*).",
      },
      {
        lead: "Since ",
        next: "it holds that",
        label: "… it holds that (*statement*).",
      },
    ]);
  });
});

describe("proofStepContinuations", () => {
  test("after a complete name, at the cursor", () => {
    const line = "By positivity of dist_Y";
    expect(offer(line)?.from).toBe(line.length);
  });

  test("after a reason and a space", () => {
    const line = "Since x < y ";
    expect(offer(line)?.from).toBe(line.length);
  });

  test("replacing the start of the next words", () => {
    const line = "By positivity of dist_Y it ho";
    expect(offer(line)?.from).toBe(line.length - "it ho".length);
  });

  test("after a reason in brackets, a bullet or indentation", () => {
    expect(offer("By (positivity of d)")).not.toBeNull();
    expect(offer("- By positivity of d")).not.toBeNull();
    expect(offer("  By positivity of d")).not.toBeNull();
  });

  test("not while the reason may still be the start of a name", () => {
    expect(offer("By pos")).toBeNull();
    expect(offer("By positivity ")).toBeNull();
  });

  test("not without a reason", () => {
    expect(offer("By ")).toBeNull();
    expect(offer("By it")).toBeNull();
  });

  test("not with text after the cursor, as in a template being filled", () => {
    expect(offer("By (positivity of d", ") it holds that 0 = 0.")).toBeNull();
  });

  test("not for other sentences", () => {
    expect(offer("We conclude that x ")).toBeNull();
  });
});
