export function markdown(
  items: { type: string; text: string; checked?: boolean }[],
) {
  return items
    .map(({ type, text, checked }) => {
      switch (type) {
        case "heading":
          return "## " + text;
        case "quote":
          return "> " + text.replaceAll("\n", "\n> ");
        case "list":
          return "- " + text.replaceAll("\n", "\n- ");
        case "check":
          return (checked ? "☑ " : "☐ ") + text;
        case "code": {
          const fence = "~".repeat(
            Math.max(
              3,
              ...Array.from(text.matchAll(/~+/g), (m) => m[0].length + 1),
            ),
          );
          return fence + "\n" + text + "\n" + fence;
        }
        default:
          return text;
      }
    })
    .join("\n\n");
}
