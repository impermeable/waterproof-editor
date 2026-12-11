import { BLOCK_NAME, Block } from "./block";
import {
  CodeBlock,
  ContainerBlock,
  ContainerWidgetBlock,
  HintBlock,
  InputAreaBlock,
  MarkdownBlock,
  MathDisplayBlock,
  NewlineBlock,
  StudentHiddenBlock,
  TextWidgetBlock,
} from "./blocktypes";

export const isInputAreaBlock = (block: Block): block is InputAreaBlock =>
  block.type === BLOCK_NAME.INPUT_AREA;
export const isHintBlock = (block: Block): block is HintBlock =>
  block.type === BLOCK_NAME.HINT;
export const isMathDisplayBlock = (block: Block): block is MathDisplayBlock =>
  block.type === BLOCK_NAME.MATH_DISPLAY;
export const isCodeBlock = (block: Block): block is CodeBlock =>
  block.type === BLOCK_NAME.CODE;
export const isMarkdownBlock = (block: Block): block is MarkdownBlock =>
  block.type === BLOCK_NAME.MARKDOWN;
export const isNewlineBlock = (block: Block): block is NewlineBlock =>
  block.type === BLOCK_NAME.NEWLINE;
export const isContainerBlock = (block: Block): block is ContainerBlock =>
  block.type === BLOCK_NAME.CONTAINER;
export const isStudentHiddenBlock = (
  block: Block,
): block is StudentHiddenBlock => block.type === BLOCK_NAME.STUDENT_HIDDEN;
export const isContainerWidgetBlock = (
  block: Block,
): block is ContainerWidgetBlock => block.type === BLOCK_NAME.CONTAINER_WIDGET;
export const isTextWidgetBlock = (block: Block): block is TextWidgetBlock =>
  block.type === BLOCK_NAME.TEXT_WIDGET;
