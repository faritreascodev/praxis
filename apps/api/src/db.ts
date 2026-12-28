import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
export async function connect(url = process.env.DATABASE_URL, path = ".data") {
  if (!url && process.env.NODE_ENV === "production")
    throw Error("DATABASE_URL requerida");
  const client = url
    ? new pg.Pool({ connectionString: url, max: 8 })
    : new PGlite(path);
  // An idle connection dropped by the server must not stop the process.
  if (client instanceof pg.Pool)
    client.on("error", (e) => console.error(JSON.stringify({ db: e.message })));
  async function query<T = Record<string, unknown>>(
    sql: string,
    args: unknown[] = [],
  ): Promise<T[]> {
    const result =
      client instanceof pg.Pool
        ? await client.query(sql, args)
        : await client.query(sql, args);
    return result.rows as T[];
  }
  await query("create table if not exists migrations(version int primary key)");
  for (const version of Array.from({ length: 12 }, (_, i) => i + 1)) {
    if (
      (
        await query("select version from migrations where version=$1", [
          version,
        ])
      ).length
    )
      continue;
    const sql = await readFile(
      new URL(
        "../migrations/" + String(version).padStart(3, "0") + ".sql",
        import.meta.url,
      ),
      "utf8",
    );
    const batch =
      "begin;" + sql + "insert into migrations values(" + version + ");commit;";
    if (client instanceof pg.Pool) await client.query(batch);
    else await client.exec(batch);
  }
  return {
    query,
    close: () => (client instanceof pg.Pool ? client.end() : client.close()),
  };
}
export type DB = Awaited<ReturnType<typeof connect>>;
