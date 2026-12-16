import { EditorView, NodeView, ViewMutationRecord } from "prosemirror-view";
import { Node as ProseNode } from "prosemirror-model";
import { Mapping, pmIndex, textOffset } from "../mapping";
import { WaterproofEditor } from "../editor";

export type WidgetInfo = {
  getPos: () => number | undefined;
  node: ProseNode;
  view: EditorView;
  mappingRef: Mapping;
  editorRef: WaterproofEditor;
};

export abstract class AbstractWidget<State = unknown> implements NodeView {
  protected state!: State; // Assigned by subclasses Widget and ContainerWidget

  private info: WidgetInfo;

  dom!: HTMLElement; // Assigned by subclasses Widget and ContainerWidget

  /** TODO: If this node is not supposed to have any children, we should somehow enforce that this is always undefined */
  contentDOM?: HTMLElement;

  /** Default node selection styling. */
  selectNode() {
    // TODO:
    // this.dom.focus();
    this.dom.classList.add("ProseMirror-selectednode");
  }

  /** Default node deselection styling. */
  deselectNode() {
    this.dom.classList.remove("ProseMirror-selectednode");
  }

  setSelection?:
    | ((anchor: number, head: number, root: Document | ShadowRoot) => void)
    | undefined;

  stopEvent() {
    return true;
  }

  ignoreMutation?: (mutation: ViewMutationRecord) => boolean;
  destroy?: (() => void) | undefined;

  // update?: ((node: ProseNode, decorations: readonly Decoration[], innerDecorations: DecorationSource) => boolean) | undefined;
  update(node: ProseNode): boolean {
    if (node.type !== this.info.node.type) return false;
    this.info.node = node;
    return true;
  }

  constructor(widgetInfo: WidgetInfo) {
    this.info = widgetInfo;
  }

  protected get view() {
    return this.info.view;
  }

  protected get node() {
    return this.info.node;
  }

  protected get mapping() {
    return this.info.mappingRef;
  }

  protected pmIndexToTextOffset(idx: number): number {
    return this.info.mappingRef.pmIndexToTextOffset(pmIndex(idx));
  }

  protected textOffsetToPmIndex(offset: number): number {
    return this.info.mappingRef.textOffsetToPmIndex(textOffset(offset));
  }

  protected get wpEditor() {
    return this.info.editorRef;
  }

  protected get tr() {
    return this.info.view.state.tr;
  }

  public getPos() {
    return this.info.getPos();
  }
}
