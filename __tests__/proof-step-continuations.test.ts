// AI-generated, might encode existing buggy behaviour.
import { expect } from "@jest/globals";
import { CompletionResult, snippetCompletion } from "@codemirror/autocomplete";
import {
  proofStepContinuations,
  shapesOf,
} from "../src/codeview/proof-step-continuations";
import { CH3_NAMES, PROOF_STEPS } from "./completion-fixtures";

// Which rest of a proof step is offered, and which text it replaces. What the
// student sees is tested in `completions.test.ts`.

// Like code-plugin.ts, which turns proof steps into snippet completions.
const steps = PROOF_STEPS.map((p) => snippetCompletion(p.template, p));
const shapes = shapesOf(steps);
const names = CH3_NAMES.map((c) => c.label);

const offer = (lineBefore: string, lineAfter = "") =>
  proofStepContinuations(
    lineBefore,
    lineAfter,
    lineBefore.length,
    shapes,
    names,
  );
const labels = (r: CompletionResult | null) => r?.options.map((o) => o.label);

const HOLDS = "… it holds that (*statement*).";
const HOLDS_AS = "… it holds that (*statement*) as ((*label*)).";
const AS = "… as ((*label*)).";

describe("shapesOf", () => {
  test("splits proof steps that start with words at their holes", () => {
    expect(
      shapes.map((s) => [s.lead, s.afterHoles.map((a) => a.next)]),
    ).toEqual([
      ["By ", ["it holds that", "."]],
      ["By ", ["it holds that", "as", "."]],
      ["Since ", ["it holds that", "."]],
      ["Take ", [":", "."]],
      ["Take ", [">", "."]],
      ["Use ", [":=", "in", "."]],
      ["We conclude that ", ["."]],
      ["We need to show that ", ["."]],
    ]);
  });

  test("shows the rest of the template when the label does not match it", () => {
    const template = "By (${i}) it holds that ${0 = 0}.${}";
    const step = { label: "By ((*lemma*)) we get (*statement*).", template };
    const [shape] = shapesOf([snippetCompletion(template, step)]);
    expect(shape.afterHoles.map((a) => a.label)).toEqual([
      "… it holds that ….",
      "… .",
    ]);
  });
});

describe("proofStepContinuations, after the first hole", () => {
  test("after a complete name, at the cursor", () => {
    const line = "By positivity of dist_Y";
    expect(offer(line)?.from).toBe(line.length);
    expect(labels(offer(line))).toEqual([HOLDS, HOLDS_AS]);
  });

  test("after a single word and a space", () => {
    expect(labels(offer("By f_increasing "))).toEqual([HOLDS, HOLDS_AS]);
    expect(labels(offer("Since h "))).toEqual([HOLDS]);
  });

  test("replacing the start of the next words", () => {
    const line = "Since x < y it ho";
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

  test("not at every space in a statement", () => {
    expect(offer("Since x < y ")).toBeNull();
  });

  test("not without a reason", () => {
    expect(offer("By ")).toBeNull();
    expect(offer("By it")).toBeNull();
  });

  test("not for other sentences", () => {
    expect(offer("We conclude that x ")).toBeNull();
  });
});

describe("proofStepContinuations, after later holes", () => {
  test("offers what comes after the hole the cursor is in", () => {
    const line = "By positivity of d it holds that d(x, y) ≥ 0 a";
    const result = offer(line);
    expect(labels(result)).toEqual([AS]);
    expect(result?.from).toBe(line.length - 1);
  });

  test("after a single word and a space", () => {
    expect(labels(offer("By positivity of d it holds that h "))).toEqual([AS]);
  });

  test("not right after the words before the hole", () => {
    expect(offer("By positivity of d it holds that ")).toBeNull();
  });

  test("replaces a final `.` after the cursor", () => {
    const line = "By positivity of d it holds that x a";
    const result = offer(line, ".");
    expect(labels(result)).toEqual([AS]);
    expect(result?.to).toBe(line.length + 1);
  });

  test("not with other text after the cursor, as in a template", () => {
    expect(offer("By (positivity of d", ") it holds that 0 = 0.")).toBeNull();
  });
});

describe("proofStepContinuations, after a one-word first hole and a symbol", () => {
  test("offers the variants after the word and a space", () => {
    const line = "Take x ";
    expect(labels(offer(line))).toEqual(["… : (*type*).", "… > (*number*)."]);
    expect(offer(line)?.from).toBe(line.length);
  });

  test("replacing the part of the symbol that was typed", () => {
    const line = "Take x >";
    expect(labels(offer(line))).toEqual(["… > (*number*)."]);
    expect(offer(line)?.from).toBe(line.length - 1);
  });

  test("continues with the words after a later hole", () => {
    expect(labels(offer("Use x "))).toEqual([
      "… := (*expression*) in ((*label*)).",
    ]);
    expect(labels(offer("Use x := 5 i"))).toEqual(["… in ((*label*))."]);
  });

  test("not without a space after the word", () => {
    expect(offer("Take x")).toBeNull();
  });

  test("not when the first hole is more than one word", () => {
    expect(offer("Take x y ")).toBeNull();
  });

  test("not when the word starts a longer name", () => {
    expect(offer("Take positivity ")).toBeNull();
  });

  test("not when the symbol is the end of the step", () => {
    expect(offer("We conclude that x ")).toBeNull();
  });
});
