import { z } from "zod";
export const task = z.strictObject({
  priority: z.int().min(0).max(2).default(0),
  note: z.uuid().nullable().default(null),
  title: z.string().trim().min(1).max(240),
  day: z.iso.date().nullable(),
  state: z.enum(["inbox", "todo", "doing", "done"]),
  project: z.uuid().nullable(),
});
