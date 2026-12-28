import { z } from "zod";
export const task = z.strictObject({
  title: z.string().trim().min(1).max(240),
  day: z.iso.date().nullable(),
  state: z.enum(["inbox", "todo", "doing", "done"]),
  project: z.uuid().nullable(),
});
