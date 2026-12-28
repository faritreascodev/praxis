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
export { markdown } from "../../../packages/shared/markdown.ts";
