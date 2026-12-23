import { ReplaceAroundStep, ReplaceStep } from "prosemirror-transform";
import { OperationType } from "./types";

export function typeFromStep(
  step: ReplaceStep | ReplaceAroundStep,
): OperationType {
  if (step.from == step.to) return OperationType.insert;
  if (step.slice.content.firstChild == null) {
    return OperationType.delete;
  } else {
    return OperationType.replace;
  }
}

export function countNewlines(s: string): number {
  let count = 0;
  for (const char of s) {
    if (char === "\n") count++;
  }
  return count;
}
