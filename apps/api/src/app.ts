import { layout } from "./layout.ts";
import { notes } from "./notes.ts";
import { search } from "./search.ts";
import { connections } from "./connections.ts";
import { modules, postDue, readSpace } from "./modules.ts";
import { backup } from "./backup.ts";
import { trash } from "./trash.ts";
import express from "express";
import helmet from "helmet";
import cookies from "cookie-parser";
import { z } from "zod";
import { auth } from "./auth.ts";
import type { DB } from "./db.ts";
const json = express.json({ limit: "256kb" });
export function app(db: DB) {
  const api = express();
  api.use(
    helmet(),
    cookies(),
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      res.on("finish", () =>
        console.info(
          JSON.stringify({ method: req.method, status: res.statusCode }),
        ),
      );
      if (
        req.method !== "GET" &&
        req.get("origin") !== (process.env.ORIGIN || "http://localhost:3100")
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
    layout(db),
    connections(db),
    notes(db),
    trash(db),
    backup(db),
    modules(db),
  );
  api.get("/api/v1/workspace", async (_, res) => {
    await postDue(db, res.locals.space);
    res.json({
      owner: res.locals.owner,
      expires: res.locals.expires,
      ...(await readSpace(db, res.locals.space)),
    });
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
