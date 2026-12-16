import { Node as ProseNode } from "prosemirror-model";
import { ReplaceStep } from "prosemirror-transform";
import { Plugin, PluginKey, PluginSpec } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { Mapping, Widgets } from "../api";
import { TextWidget } from "./textWidget";
import { AbstractWidget } from "./abstractWidget";
import { WaterproofEditor } from "../editor";

type WidgetPluginState = {
  activeNodeViews: Set<AbstractWidget>;
};

export const WIDGET_PLUGIN_KEY = new PluginKey<WidgetPluginState>(
  "waterproof-widget-plugin",
);

class WidgetError extends Error {
  constructor(message: string) {
    super("[WidgetError] " + message);
  }
}

function widgetIdFromNode(node: ProseNode): string {
  const widgetId = node.attrs.id;
  return typeof widgetId === "string" ? widgetId : "";
}

function createWidgetInstance(
  widgetDefinitions: Required<Widgets>,
  editorRef: WaterproofEditor,
  mappingRef: Mapping,
) {
  // Function that given a prosenode constructs a widget
  return (
    node: ProseNode,
    view: EditorView,
    getPos: () => number | undefined,
  ): AbstractWidget => {
    const pluginState = WIDGET_PLUGIN_KEY.getState(view.state);
    if (!pluginState) {
      throw new WidgetError("Could not retrieve widget plugin state");
    }

    const widgetType: string = widgetIdFromNode(node);
    console.log("TRYING TO CREATE", widgetType);
    const widgetConstructor = widgetDefinitions.text[widgetType];
    if (widgetConstructor === undefined) {
      const containerWidgetConstructor =
        widgetDefinitions.container[widgetType];
      if (containerWidgetConstructor === undefined) {
        throw new WidgetError(`No widget registered for type "${widgetType}"`);
      }
      const widget = new containerWidgetConstructor(
        { node, getPos, view, mappingRef, editorRef },
        node,
      );
      pluginState.activeNodeViews.add(widget);
      return widget;
    }

    const widget = new widgetConstructor(
      { node, getPos, view, mappingRef, editorRef },
      node.textContent,
    );

    pluginState.activeNodeViews.add(widget);

    return widget;
  };
}

const widgetPluginSpec = (
  widgetDefinitions: Required<Widgets>,
  editorRef: WaterproofEditor,
  mappingRef: Mapping,
): PluginSpec<WidgetPluginState> => {
  return {
    key: WIDGET_PLUGIN_KEY,
    state: {
      init() {
        return {
          activeNodeViews: new Set<TextWidget>(),
        };
      },
      apply(tr, value) {
        if (tr.steps.length > 0) {
          for (const step of tr.steps) {
            if (
              step instanceof ReplaceStep &&
              step.slice.content.firstChild === null
            ) {
              for (const widget of Array.from(value.activeNodeViews)) {
                const pos = widget.getPos();
                if (pos === undefined || (pos >= step.from && pos < step.to)) {
                  value.activeNodeViews.delete(widget);
                }
              }
            }
          }
        }

        for (const widget of Array.from(value.activeNodeViews)) {
          if (widget.getPos() === undefined) {
            value.activeNodeViews.delete(widget);
          }
        }

        return value;
      },
    },
    props: {
      nodeViews: {
        widget: createWidgetInstance(widgetDefinitions, editorRef, mappingRef),
        containerWidget: createWidgetInstance(
          widgetDefinitions,
          editorRef,
          mappingRef,
        ),
      },
    },
  };
};

export const widgetPlugin = (
  widgetDefinitions: Required<Widgets>,
  editorRef: WaterproofEditor,
  mappingRef: Mapping,
) => {
  return new Plugin(widgetPluginSpec(widgetDefinitions, editorRef, mappingRef));
};
