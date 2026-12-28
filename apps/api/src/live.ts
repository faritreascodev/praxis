import { Router, type Request, type Response } from "express";
import type { DB } from "./db.ts";

type Listener = { check: (by?: string) => Promise<void>; close: () => void };
const pulse = 20000;
const most = 24;
export const clientOf = (req: Request) =>
  String(req.get("X-Praxis-Client") || "").slice(0, 64);

// Tells the devices of a space that something changed. It never sends content:
// each device asks for the space with its own session.
export function live(db: DB) {
  const spaces = new Map<string, Set<Listener>>();
  const announce = (space: string, by: string) => {
    for (const l of spaces.get(space) ?? []) void l.check(by);
  };
  const router = Router();
  router.get("/changes", async (req: Request, res: Response) => {
    const { space, session } = res.locals;
    const others = spaces.get(space) ?? new Set<Listener>();
    spaces.set(space, others);
    if (others.size >= most) others.values().next().value?.close();
    res.set({
      "Content-Type": "text/event-stream",
      // no-transform keeps proxies from holding messages to compress them.
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    });
    res.flushHeaders();
    let last = -1;
    const listener: Listener = {
      async check(by) {
        try {
          const [row] = await db.query<{ version: number }>(
            `select version from spaces s join sessions x on x.space=s.id
where s.id=$1 and x.id=$2 and x.expires>now()`,
            [space, session],
          );
          // A revoked or expired session stops receiving at once.
          if (!row) listener.close();
          else if (by !== undefined || row.version !== last) {
            last = row.version;
            res.write(
              "data: " + JSON.stringify({ version: last, by }) + "\n\n",
            );
          } else res.write(":\n\n");
        } catch {
          listener.close();
        }
      },
      close() {
        clearInterval(timer);
        others.delete(listener);
        if (!others.size && spaces.get(space) === others) spaces.delete(space);
        res.end();
      },
    };
    const timer = setInterval(() => void listener.check(), pulse);
    others.add(listener);
    res.on("close", listener.close);
    await listener.check();
  });
  return { router, announce };
}
