import { hash, verify, Algorithm } from "@node-rs/argon2";
import { randomBytes, createHash } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import type { DB } from "./db.ts";
const credentials = z.object({
  email: z.email().toLowerCase(),
  password: z.string().min(12).max(128),
});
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
  router.post(
    "/login",
    rateLimit({ limit: 8, windowMs: 60000 }),
    async (req, res) => {
      const { email, password } = credentials.parse(req.body);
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
        "insert into sessions values($1,$2,$3,now()+interval '12 hours')",
        [digest(token), user.id, user.space],
      );
      res.cookie("sid", token, { ...cookie, maxAge: 43200000 }).sendStatus(204);
    },
  );
  router.use(async (req, res, next) => {
    const token = digest(String(req.cookies.sid || ""));
    const [session] = await query(
      "select uid,space,expires from sessions where token=$1 and expires>now()",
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
    res.clearCookie("sid", cookie).sendStatus(204);
  });
  return router;
}
