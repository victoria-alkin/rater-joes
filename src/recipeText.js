// Turn a recipe's free-text "Steps / ingredients" into sections for display.
//
// Recipes are typed like:
//   Ingredients:
//   -Sweet potato
//   -Olive oil
//   Steps:
//   -Preheat oven to 400 degrees
//   -Peel sweet potato
//
// -> [{ title: "Ingredients", kind: "bullets", items: [...] },
//     { title: "Steps", kind: "numbered", items: [...] }]
//
// Lines that aren't list items become paragraphs, so anything typed
// differently still shows up (nothing is dropped).

const NUMBERED = /^(steps?|directions?|instructions?|method|preparation|how to make( it)?)$/i;
const LIST_ITEM = /^\s*(?:[-*•–]|\d+[.)])\s*/;

export function parseRecipeText(text) {
  const sections = [];
  let current = null;

  const startSection = (title) => {
    current = {
      title,
      kind: title && NUMBERED.test(title.trim()) ? "numbered" : "bullets",
      items: [],
      paragraphs: [],
    };
    sections.push(current);
  };

  for (const raw of (text || "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;

    // "Ingredients:" or "Steps: -first item" (short label ending in a colon)
    const header = line.match(/^([A-Za-z][A-Za-z /&']{1,28}):\s*(.*)$/);
    if (header && !LIST_ITEM.test(line)) {
      startSection(header[1].trim());
      const rest = header[2].trim();
      if (rest) current.items.push(rest.replace(LIST_ITEM, ""));
      continue;
    }

    if (!current) startSection(null);
    if (LIST_ITEM.test(line)) {
      current.items.push(line.replace(LIST_ITEM, "").trim());
    } else {
      // Plain line (not "-item"): keep it as a paragraph in this section
      current.paragraphs.push(line);
    }
  }

  return sections.filter((s) => s.items.length || s.paragraphs.length);
}
