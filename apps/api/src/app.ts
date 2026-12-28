import { layout } from "./layout.ts";
import { notes } from "./notes.ts";
import { search } from "./search.ts";
import { connections } from "./connections.ts";
import { modules, postDue, readSpace } from "./modules.ts";
import { backup } from "./backup.ts";
import { trash } from "./trash.ts";
import { clientOf, live } from "./live.ts";
import express from "express";
import helmet from "helmet";
import cookies from "cookie-parser";
import { z } from "zod";
import { auth } from "./auth.ts";
import type { DB } from "./db.ts";
const json = express.json({ limit: "256kb" });
// Several addresses may serve the same space, such as localhost and a private domain.
const origins = () =>
  (process.env.ORIGIN || "http://localhost:3100")
    .split(",")
    .map((o) => o.trim());
export function app(db: DB) {
  const api = express();
  const { router: changes, announce } = live(db);
  api.use(
    helmet(),
    cookies(),
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      res.on("finish", () => {
        console.info(
          JSON.stringify({ method: req.method, status: res.statusCode }),
        );
        if (req.method !== "GET" && res.statusCode < 400 && res.locals.space)
          announce(res.locals.space, clientOf(req));
      });
      if (
        req.method !== "GET" &&
        !origins().includes(req.get("origin") ?? "")
      ) {
        res.sendStatus(403);
        return;
      }
      next();
    },
    // Import accepts larger files, so it parses its own body after authentication.
    (req, res, next) =>
      req.path === "/api/v1/import" ? next() : json(req, res, next),
  );
  api.get("/health", async (_, res) => {
    await db.query("select 1");
    res.sendStatus(200);
  });
  api.use("/api/v1", auth(db));
  api.get("/api/v1/search", search(db));
  api.use(
    "/api/v1",
    changes,
    layout(db),
    connections(db),
    notes(db),
    trash(db),
    backup(db),
    modules(db),
  );
  api.get("/api/v1/workspace", async (req, res) => {
    const { space, owner, expires } = res.locals;
    await postDue(db, space);
    const current = async () =>
      (
        await db.query<{ version: number }>(
          "select version from spaces where id=$1",
          [space],
        )
      )[0].version;
    let version = await current();
    res.set("X-Praxis-Expires", new Date(expires).toISOString());
    if (req.get("If-None-Match") === `"${version}"`) {
      res.status(304).end();
      return;
    }
    // Several queries make one picture. If something changed in between, read it again.
    let rows = await readSpace(db, space);
    for (let left = 3; left; left--) {
      const after = await current();
      if (after === version) break;
      version = after;
      rows = await readSpace(db, space);
    }
    res.set("ETag", `"${version}"`);
    res.json({ owner, expires, version, ...rows });
  });
  const errors: express.ErrorRequestHandler = (err, _, res, _next) => {
    const status =
      err instanceof z.ZodError || err.status === 400
        ? 400
        : err.code === "23503"
          ? 404
          : err.code === "23505"
            ? 409
            : err.status === 413
              ? 413
              : 500;
    // Messages may quote personal content. Log only the kind of failure.
    if (status === 500)
      console.error(JSON.stringify({ error: err.name, code: err.code }));
    if (process.env.DEBUG_ERRORS) console.error(err);
    res.sendStatus(status);
  };
  api.use(errors);
  return api;
}
