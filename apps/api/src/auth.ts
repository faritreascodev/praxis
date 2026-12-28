import { hash, verify, Algorithm } from "@node-rs/argon2";
import { randomBytes, createHash } from "node:crypto";
import { Router, type Request } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import type { DB } from "./db.ts";
const credentials = z.object({
  email: z.email().toLowerCase(),
  password: z.string().min(12).max(128),
});
const lasting = "30 days";
// The server ends an unused session after that time. The cookie only has to outlive it.
const year = 365 * 86400000;
// A short name so that the person recognises each device. It is not used to decide access.
export function deviceOf(agent = "") {
  const first = (list: [RegExp, string][]) =>
    list.find(([r]) => r.test(agent))?.[1];
  const browser = first([
    [/Edg/, "Edge"],
    [/OPR/, "Opera"],
    [/Firefox|FxiOS/, "Firefox"],
    [/Chrome|CriOS/, "Chrome"],
    [/Safari/, "Safari"],
  ]);
  const system = first([
    [/iPhone/, "iPhone"],
    [/iPad/, "iPad"],
    [/Android/, "Android"],
    [/Windows/, "Windows"],
    [/Mac OS/, "Mac"],
    [/Linux/, "Linux"],
  ]);
  return [browser, system].filter(Boolean).join(" en ") || "Otro dispositivo";
}
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const seal = (password: string) =>
  hash(password, {
    algorithm: Algorithm.Argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
export async function provision(db: DB, input: unknown) {
  const { email, password } = credentials.parse(input);
  const secret = await seal(password);
  await db.query(
    `with u as (insert into users(email,secret) values($1,$2) returning id), w as (insert into spaces(name) values('Personal') returning id) insert into members select u.id,w.id from u,w`,
    [email, secret],
  );
}
export function auth({ query }: DB) {
  const router = Router();
  const cookie = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/api/v1",
  };
  // Behind a TLS proxy the browser declares the secure origin, already checked against the list.
  const options = (req: Request) => ({
    ...cookie,
    secure: cookie.secure || !!req.get("origin")?.startsWith("https:"),
  });
  router.post(
    "/login",
    // The proxy gives every visitor the same address, so attempts are counted per account.
    rateLimit({ limit: 60, windowMs: 60000 }),
    rateLimit({
      limit: 8,
      windowMs: 60000,
      keyGenerator: (req) =>
        String(req.body?.email ?? "")
          .trim()
          .toLowerCase()
          .slice(0, 254),
    }),
    async (req, res) => {
      const { email, password } = credentials.parse(req.body);
      const remember = req.body.remember === "on";
      const [user] = await query<{ id: string; secret: string; space: string }>(
        "select id,secret,space from users join members on uid=id where email=$1 order by space limit 1",
        [email],
      );
      if (!user || !(await verify(user.secret, password))) {
        res.sendStatus(401);
        return;
      }
      const token = randomBytes(32).toString("hex");
      await query("delete from sessions where expires<now()");
      await query(
        `insert into sessions(token,uid,space,label,lasting,expires)
values($1,$2,$3,$4,$5,now()+$6::interval)`,
        [
          digest(token),
          user.id,
          user.space,
          deviceOf(req.get("user-agent")),
          remember,
          remember ? lasting : "12 hours",
        ],
      );
      res
        .cookie("sid", token, {
          ...options(req),
          maxAge: remember ? year : 43200000,
        })
        .sendStatus(204);
    },
  );
  router.use(async (req, res, next) => {
    const token = digest(String(req.cookies.sid || ""));
    const [session] = await query<{
      id: string;
      uid: string;
      space: string;
      expires: string | Date;
      lasting: boolean;
      stale: boolean;
    }>(
      `select id,uid,space,expires,lasting,seen<now()-interval '1 hour' as stale
from sessions where token=$1 and expires>now()`,
      [token],
    );
    if (!session) {
      res.sendStatus(401);
      return;
    }
    const owner = session.uid + "@" + session.space;
    if (req.get("X-Praxis-Owner") && req.get("X-Praxis-Owner") !== owner) {
      res.sendStatus(401);
      return;
    }
    if (session.stale) {
      const [renewed] = await query<{ expires: string | Date }>(
        `update sessions set seen=now(),
expires=case when lasting then now()+$2::interval else expires end where id=$1 returning expires`,
        [session.id, lasting],
      );
      if (renewed) session.expires = renewed.expires;
    }
    res.locals.session = session.id;
    res.locals.uid = session.uid;
    res.locals.owner = owner;
    res.locals.expires = session.expires;
    res.locals.space = session.space;
    next();
  });
  router.post(
    "/password",
    rateLimit({ limit: 8, windowMs: 60000 }),
    async (req, res) => {
      const { current, password } = z
        .strictObject({
          current: z.string().max(128),
          password: credentials.shape.password,
        })
        .parse(req.body);
      const [user] = await query<{ secret: string }>(
        "select secret from users where id=$1",
        [res.locals.uid],
      );
      if (!(await verify(user.secret, current))) {
        res.sendStatus(403);
        return;
      }
      // Other devices must sign in again with the new password.
      await query(
        "with u as (update users set secret=$1 where id=$2) delete from sessions where uid=$2 and token<>$3",
        [await seal(password), res.locals.uid, digest(req.cookies.sid)],
      );
      res.sendStatus(204);
    },
  );
  router.post("/logout", async (req, res) => {
    await query("delete from sessions where token=$1", [
      digest(req.cookies.sid),
    ]);
    res.clearCookie("sid", options(req)).sendStatus(204);
  });
  router.get("/sessions", async (_, res) => {
    res.json(
      await query(
        `select id,label,created,seen,lasting,id=$2 as current from sessions
where uid=$1 and expires>now() order by seen desc`,
        [res.locals.uid, res.locals.session],
      ),
    );
  });
  router.delete("/sessions/:id", async (req, res) => {
    const [gone] = await query(
      "delete from sessions where uid=$1 and id=$2 returning id",
      [res.locals.uid, z.uuid().parse(req.params.id)],
    );
    res.sendStatus(gone ? 204 : 404);
  });
  return router;
}
