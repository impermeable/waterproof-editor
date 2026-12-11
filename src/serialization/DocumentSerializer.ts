import { Fragment, Node } from "prosemirror-model";
import { WaterproofSchema } from "../schema";
import { TagConfiguration } from "../api";
import { SchemaCell } from "../schema/schema";

export function makeNeighbors(
  above: Node | null | undefined,
  twoAbove: Node | null | undefined,
  below: Node | null | undefined,
  twoBelow: Node | null | undefined,
): (skipNewlines: boolean) => {
  nodeAbove: string | null;
  nodeBelow: string | null;
} {
  return (skipNewlines) => {
    let nodeAbove = above?.type.name ?? null;
    let nodeBelow = below?.type.name ?? null;
    if (nodeAbove === "newline" && skipNewlines)
      nodeAbove = twoAbove?.type.name ?? null;
    if (nodeBelow === "newline" && skipNewlines)
      nodeBelow = twoBelow?.type.name ?? null;
    return { nodeAbove, nodeBelow };
  };
}

export class SerializationError extends Error {
  constructor(message: string) {
    super("[SerializationError] " + message);
  }
}

export type NeighborNodes = (skipNewlines: boolean) => {
  nodeAbove: string | null;
  nodeBelow: string | null;
};

export type AllSerializers = {
  // All schema cells
  [K in keyof typeof SchemaCell as `serialize${K}`]: (
    node: Node,
    parentNodeType: string | null,
    neighbors: NeighborNodes,
  ) => string;
};

export abstract class DocumentSerializer implements AllSerializers {
  /**
   * Describes how to turn a code node into a string representation.
   * @param codeNode The code node that is going to be serialized
   * @param parentNode The parent node of this node (if it has one)
   * @param neighbors Function that upon calling will return the neighbors of the node being serialized. When `skipNewlines` is set and the *direct* neighbors
   * of the node are newline nodes they will be skipped and the next nodes will be returned (if they exist).
   */
  abstract serializeCode(
    codeNode: Node,
    parentNode: string | null,
    neighbors: (skipNewlines: boolean) => {
      nodeAbove: string | null;
      nodeBelow: string | null;
    },
  ): string;

  abstract serializeWidgetContent(
    codeNode: Node,
    parentNode: string | null,
    neighbors: (skipNewlines: boolean) => {
      nodeAbove: string | null;
      nodeBelow: string | null;
    },
  ): string;

  /**
   * Describes how to turn a math display node into a string representation.
   * @param mathNode The math node that is going to be serialized
   * @param parentNode The parent node of this node (if it has one)
   * @param neighbors Function that upon calling will return the neighbors of the node being serialized. When `skipNewlines` is set and the *direct* neighbors
   * of the node are newline nodes they will be skipped and the next nodes will be returned (if they exist).
   */
  abstract serializeMathDisplay(
    mathNode: Node,
    parentNode: string | null,
    neighbors: (skipNewlines: boolean) => {
      nodeAbove: string | null;
      nodeBelow: string | null;
    },
  ): string;
  /**
   * Describes how to turn a markdown node into a string representation.
   * @param codeNode The markdown node that is going to be serialized
   * @param parentNode The parent node of this node (if it has one)
   * @param neighbors Function that upon calling will return the neighbors of the node being serialized. When `skipNewlines` is set and the *direct* neighbors
   * of the node are newline nodes they will be skipped and the next nodes will be returned (if they exist).
   */
  abstract serializeMarkdown(
    markdownNode: Node,
    parentNode: string | null,
    neighbors: (skipNewlines: boolean) => {
      nodeAbove: string | null;
      nodeBelow: string | null;
    },
  ): string;
  /**
   * Describes how to turn a input node into a string representation.
   * This node can have children, so you probably want to call `this.serializeNode` on every child node using
   * `inputNde.forEach((child) => {...})`
   * @param inputNode The input node that is going to be serialized
   * @param parentNode The parent node of this node (if it has one)
   * @param neighbors Function that upon calling will return the neighbors of the node being serialized. When `skipNewlines` is set and the *direct* neighbors
   * of the node are newline nodes they will be skipped and the next nodes will be returned (if they exist).
   */
  abstract serializeInputArea(
    inputNode: Node,
    parentNode: string | null,
    neighbors: (skipNewlines: boolean) => {
      nodeAbove: string | null;
      nodeBelow: string | null;
    },
  ): string;
  /**
   * Describes how to turn a hint node into a string representation. This function can query the title of the node via
   * `hint.attrs.title`. This node can have children, so you probably want to call `this.serializeNode` on every child node using
   * `hintNode.forEach((child) => {...})`
   * @param hintNode The hint node that is going to be serialized
   * @param parentNode The parent node of this node (if it has one)
   * @param neighbors Function that upon calling will return the neighbors of the node being serialized. When `skipNewlines` is set and the *direct* neighbors
   * of the node are newline nodes they will be skipped and the next nodes will be returned (if they exist).
   */
  abstract serializeHint(
    hintNode: Node,
    parentNode: string | null,
    neighbors: (skipNewlines: boolean) => {
      nodeAbove: string | null;
      nodeBelow: string | null;
    },
  ): string;

  abstract serializeWidget(
    widgetNode: Node,
    parentNode: string | null,
    neighbors: (skipNewlines: boolean) => {
      nodeAbove: string | null;
      nodeBelow: string | null;
    },
  ): string;

  /**
   * Describes how to turn a container node into a string representation.
   * This node can have children (including input areas and hints), so you probably want to call `this.serializeNode` on every child node.
   * The container's name can be retrieved via `containerNode.attrs.name`.
   * @param containerNode The container node that is going to be serialized
   * @param parentNode The parent node of this node (if it has one)
   * @param neighbors Function that upon calling will return the neighbors of the node being serialized.
   */
  abstract serializeContainer(
    containerNode: Node,
    parentNode: string | null,
    neighbors: (skipNewlines: boolean) => {
      nodeAbove: string | null;
      nodeBelow: string | null;
    },
  ): string;

  /**
   * Describes how to turn a student-hidden node into a string representation.
   * This node can have children (including input areas and hints), so you probably want to call `this.serializeNode` on every child node.
   * @param studentHiddenNode The student-hidden node that is going to be serialized
   * @param parentNode The parent node of this node (if it has one)
   * @param neighbors Function that upon calling will return the neighbors of the node being serialized.
   */
  abstract serializeStudentHidden(
    studentHiddenNode: Node,
    parentNode: string | null,
    neighbors: (skipNewlines: boolean) => {
      nodeAbove: string | null;
      nodeBelow: string | null;
    },
  ): string;

  serializeText(node: Node): string {
    return node.textContent;
  }

  serializeNewline(): string {
    return "\n";
  }

  /**
   * Serializes a node to its string representation.
   * @param node The node to serialize.
   * @param parent The type name of the parent node, or null if the node is at root level.
   * @param neighbors A function that returns the node types above and below the current node, with an option to skip newline nodes.
   * @returns The serialized (string) representation of the node.
   * @throws A {@linkcode SerializationError} when the node type is not supported.
   */
  public serializeNode(
    node: Node,
    parent: string | null,
    neighbors: (skipNewlines: boolean) => {
      nodeAbove: string | null;
      nodeBelow: string | null;
    },
  ): string {
    switch (node.type) {
      case WaterproofSchema.nodes.markdown:
        return this.serializeMarkdown(node, parent, neighbors);
      case WaterproofSchema.nodes.code:
        return this.serializeCode(node, parent, neighbors);
      case WaterproofSchema.nodes.math_display:
        return this.serializeMathDisplay(node, parent, neighbors);
      case WaterproofSchema.nodes.input:
        return this.serializeInputArea(node, parent, neighbors);
      case WaterproofSchema.nodes.hint:
        return this.serializeHint(node, parent, neighbors);
      case WaterproofSchema.nodes.container:
        return this.serializeContainer(node, parent, neighbors);
      case WaterproofSchema.nodes.student_hidden:
        return this.serializeStudentHidden(node, parent, neighbors);
      case WaterproofSchema.nodes.text:
        return this.serializeText(node);
      case WaterproofSchema.nodes.newline:
        return this.serializeNewline();
      default:
        throw new SerializationError(
          `[SerializeNode] Node of type "${node.type.name}" not supported.`,
        );
    }
  }

  /**
   * Serializes a fragment of nodes into a string representation.
   *
   * This method iterates through each child node in the fragment and serializes it individually.
   * For each node, it provides context about neighboring nodes to the serialization function,
   * with an option to skip newline nodes when determining context.
   * @param fragment The node content fragment to serialize
   * @param parent The parent node name, or null if there is no parent
   * @returns The serialized string representation of the fragment
   * @throws A {@linkcode SerializationError} when the document contains a node type that is not supported by the serializer.
   */
  public serializeFragment(fragment: Fragment, parent: string | null): string {
    const output: string[] = [];
    fragment.forEach((child, _, idx) => {
      const func = makeNeighbors(
        fragment.maybeChild(idx - 1),
        fragment.maybeChild(idx - 2),
        fragment.maybeChild(idx + 1),
        fragment.maybeChild(idx + 2),
      );
      output.push(this.serializeNode(child, parent, func));
    });
    return output.join("");
  }

  /**
   * Serializes the whole ProseMirror document into its string representation.
   *
   * @param node The document node to serialize, this should probably be the root (`doc`) node of the ProseMirror document.
   * @returns The string representation of the document
   * @throws A {@linkcode SerializationError} when the document contains a node type that is not supported by the serializer.
   */
  public serializeDocument(node: Node): string {
    return this.serializeFragment(node.content, node.type.name);
  }
}

export class DefaultTagSerializer extends DocumentSerializer {
  constructor(private readonly tagConf: TagConfiguration) {
    super();
  }

  serializeCode(node: Node): string {
    return (
      this.tagConf.code.openTag + node.textContent + this.tagConf.code.closeTag
    );
  }

  serializeWidgetContent(
    node: Node,
    _parentNode: string | null,
    _neighbors: (skipNewlines: boolean) => {
      nodeAbove: string | null;
      nodeBelow: string | null;
    },
  ): string {
    return node.textContent;
  }

  serializeMathDisplay(node: Node): string {
    return (
      this.tagConf.math.openTag + node.textContent + this.tagConf.math.closeTag
    );
  }

  serializeMarkdown(node: Node): string {
    return (
      this.tagConf.markdown.openTag +
      node.textContent +
      this.tagConf.markdown.closeTag
    );
  }

  serializeInputArea(node: Node): string {
    // Has child content
    const textContent: string[] = [];
    node.forEach((child) => {
      const output = this.serializeNode(child, "input", () => {
        return { nodeAbove: null, nodeBelow: null };
      });
      textContent.push(output);
    });
    return (
      this.tagConf.input.openTag +
      textContent.join("") +
      this.tagConf.input.closeTag
    );
  }

  serializeWidget(
    widgetNode: Node,
    _parentNode: string | null,
    _neighbors: (skipNewlines: boolean) => {
      nodeAbove: string | null;
      nodeBelow: string | null;
    },
  ): string {
    const isContainer = widgetNode.attrs.isContainer;
    const textContent: string[] = [];
    widgetNode.forEach((child) => {
      const output = this.serializeNode(
        child,
        (isContainer ? "container" : "text") + "-widget",
        () => {
          return { nodeAbove: null, nodeBelow: null };
        },
      );
      textContent.push(output);
    });
    const open = isContainer
      ? this.tagConf.containerWidget.openTag(widgetNode.attrs.id)
      : this.tagConf.textWidget.openTag;
    const close = isContainer
      ? this.tagConf.containerWidget.closeTag(widgetNode.attrs.id)
      : this.tagConf.textWidget.closeTag;
    return open + textContent.join("") + close;
  }

  serializeHint(node: Node): string {
    const title = node.attrs.title;
    // Has child content
    const textContent: string[] = [];
    node.forEach((child) => {
      const output = this.serializeNode(child, "hint", () => {
        return { nodeAbove: null, nodeBelow: null };
      });
      textContent.push(output);
    });
    return (
      this.tagConf.hint.openTag(title) +
      textContent.join("") +
      this.tagConf.hint.closeTag
    );
  }

  serializeContainer(node: Node): string {
    const name = node.attrs.name as string;
    return (
      this.tagConf.container.openTag(name) +
      this.serializeFragment(node.content, "container") +
      this.tagConf.container.closeTag
    );
  }

  serializeStudentHidden(node: Node): string {
    return (
      this.tagConf.studentHidden.openTag +
      this.serializeFragment(node.content, "student_hidden") +
      this.tagConf.studentHidden.closeTag
    );
  }
}
