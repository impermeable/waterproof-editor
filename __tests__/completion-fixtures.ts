// AI-generated, might encode existing buggy behaviour.
import { Completion } from "@codemirror/autocomplete";
import { WaterproofCompletion, WaterproofSymbol } from "../src/api";

/** A name defined in the document, as the language server reports it. */
export const defined = (label: string, detail = "lemma"): Completion => ({
  label,
  detail,
  type: "variable",
});

/** Proof steps, as in waterproof-vscode's `completions/tactics.json`. */
export const PROOF_STEPS: WaterproofCompletion[] = [
  {
    label: "By ((*lemma or assumption*)) it holds that (*statement*).",
    type: "type",
    detail: "proof step",
    template: "By (${i}) it holds that ${0 = 0}.${}",
  },
  {
    label:
      "By ((*lemma or assumption*)) it holds that (*statement*) as ((*label*)).",
    type: "type",
    detail: "proof step",
    template: "By (${i}) it holds that ${0 = 0} as (${ii}).${}",
  },
  {
    label: "Since (*statement*) it holds that (*statement*).",
    type: "type",
    detail: "proof step",
    template: "Since ${1 = 1} it holds that ${0 = 0}.${}",
  },
  {
    label: "Take (*name*) : (*type*).",
    type: "type",
    detail: "proof step",
    template: "Take ${x} : ${ℝ}.${}",
  },
  {
    label: "Take (*name*) > (*number*).",
    type: "type",
    detail: "proof step",
    template: "Take ${0:x} > ${1:0}.${}",
  },
  {
    label: "Use (*name*) := (*expression*) in ((*label*)).",
    type: "type",
    detail: "proof step",
    template: "Use ${0:x} := ${1:0} in (${2:i}).${}",
  },
  {
    label: "We conclude that (*statement*).",
    type: "type",
    detail: "proof step",
    template: "We conclude that ${0 = 0}.${}",
  },
  {
    label: "We need to show that (*statement*).",
    type: "type",
    detail: "proof step",
    template: "We need to show that ${0 = 0}.${}",
  },
];

/** `\` symbols, as in waterproof-vscode's `completions/symbols+lean.json`. */
export const SYMBOLS: WaterproofSymbol[] = [
  ["\\alpha", "α"],
  ["\\to", "→"],
  ["\\top", "⊤"],
  ["\\not-equal", "≠"],
  ["\\neq", "≠"],
].map(([label, apply]) => ({ label, apply, type: "symbol" }));

/**
 * Names rocq-lsp reports for the sheet `ch3_metric_spaces.mv` of
 * waterproof-exercise-sheets. Notations are reported with their quotes
 * removed, so `'positivity' 'of' 'dist_Y'` becomes `positivity of dist_Y`.
 */
export const CH3_NAMES: Completion[] = [
  ...[
    "d_positive",
    "d_symmetric",
    "d_triangle_inequality",
    "dist_positive_Y",
    "definition_d",
    "f_injective",
    "own_work",
  ].map((n) => defined(n)),
  defined("d", "variable"),
  defined("f", "variable"),
  ...[
    "positivity of dist_Y",
    "positivity of d",
    "symmetry of dist_Y",
    "symmetry of d",
    "the triangle inequality for dist_Y",
    "the triangle inequality for d",
    "the definition of d",
    "injectivity of f",
    "non-degeneracy of d",
    "dist_Y ( x , z )",
  ].map((n) => defined(n, "notation")),
];
