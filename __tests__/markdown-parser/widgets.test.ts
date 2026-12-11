import { typeguards } from "../../src/document";
import { parse } from "../../src/markdown-defaults";

test("parse text widget", () => {
  const doc = `<text-widget data-id="text-widget-1">This is some content in a text widget.</text-widget>`;
  const blocks = parse(doc, { language: "bla" });

  expect(blocks).toHaveLength(1);
  const block = blocks[0];
  expect(typeguards.isTextWidgetBlock(block)).toBe(true);
  if (typeguards.isTextWidgetBlock(block)) {
    expect(block.widgetId).toBe("text-widget-1");
  }
  expect(block.stringContent).toBe("This is some content in a text widget.");
});

test("parse container widget", () => {
  const doc = `<container-widget data-id="container-widget-1">
\`\`\`bla
This is some content in a code block inside a container widget.
\`\`\`
</container-widget>`;
  const blocks = parse(doc, { language: "bla" });
  expect(blocks).toHaveLength(1);

  const [block] = blocks;
  expect(typeguards.isContainerWidgetBlock(block)).toBe(true);
  if (typeguards.isContainerWidgetBlock(block)) {
    expect(block.widgetId).toBe("container-widget-1");

    expect(block.innerBlocks).toHaveLength(3);
    const [nl, code, nl2] = block.innerBlocks;
    expect(typeguards.isNewlineBlock(nl)).toBe(true);
    expect(typeguards.isCodeBlock(code)).toBe(true);
    expect(typeguards.isNewlineBlock(nl2)).toBe(true);

    expect(code.stringContent).toBe(
      "This is some content in a code block inside a container widget.",
    );
  }
});

test("parse text widget with extra attrs", () => {
  const doc = `<text-widget data-id="text-widget-1" data-extra="extra-value">This is some content in a text widget.</text-widget>`;
  const blocks = parse(doc, { language: "bla" });

  expect(blocks).toHaveLength(1);
  const block = blocks[0];
  expect(typeguards.isTextWidgetBlock(block)).toBe(true);
  if (typeguards.isTextWidgetBlock(block)) {
    expect(block.widgetId).toBe("text-widget-1");
  }
  expect(block.stringContent).toBe("This is some content in a text widget.");
});

test("parse text and container widgets together", () => {
  const doc = `<text-widget data-id="text-widget-1">This is some content in a text widget.</text-widget><container-widget data-id="container-widget-1">
\`\`\`bla
This is some content in a code block inside a container widget.
\`\`\`
$$\\int_0^\\infty e^{-x} dx = 1$$
This is markdown content inside a container widget.</container-widget>`;
  const blocks = parse(doc, { language: "bla" });
  expect(blocks).toHaveLength(2);
  const [textWidget, containerWidget] = blocks;
  expect(typeguards.isTextWidgetBlock(textWidget)).toBe(true);
  expect(typeguards.isContainerWidgetBlock(containerWidget)).toBe(true);
  if (typeguards.isTextWidgetBlock(textWidget)) {
    expect(textWidget.widgetId).toBe("text-widget-1");
    expect(textWidget.stringContent).toBe(
      "This is some content in a text widget.",
    );
  }
  if (typeguards.isContainerWidgetBlock(containerWidget)) {
    expect(containerWidget.widgetId).toBe("container-widget-1");
    expect(containerWidget.innerBlocks).toHaveLength(5);
    const [nl1, code, nl2, math, markdown] = containerWidget.innerBlocks;
    expect(typeguards.isNewlineBlock(nl1)).toBe(true);
    expect(typeguards.isCodeBlock(code)).toBe(true);
    expect(typeguards.isNewlineBlock(nl2)).toBe(true);
    expect(typeguards.isMathDisplayBlock(math)).toBe(true);
    expect(typeguards.isMarkdownBlock(markdown)).toBe(true);

    expect(code.stringContent).toBe(
      "This is some content in a code block inside a container widget.",
    );
    expect(math.stringContent).toBe("\\int_0^\\infty e^{-x} dx = 1");
    expect(markdown.stringContent).toBe(
      "\nThis is markdown content inside a container widget.",
    );
  }
});
