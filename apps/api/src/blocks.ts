import { z } from "zod";
export const blocks = z
  .array(
    z.strictObject({
      type: z.enum(["text", "heading", "list", "quote", "code", "check"]),
      text: z.string().max(30000),
      checked: z.boolean().optional(),
    }),
  )
  .min(1)
  .max(200)
  .refine(
    (items) => items.reduce((size, b) => size + b.text.length, 0) <= 30000,
  );
export function markdown(items: z.infer<typeof blocks>) {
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
