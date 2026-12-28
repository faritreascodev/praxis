import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
export async function connect(url = process.env.DATABASE_URL, path = ".data") {
  if (!url && process.env.NODE_ENV === "production")
    throw Error("DATABASE_URL requerida");
  const client = url
    ? new pg.Client({ connectionString: url })
    : new PGlite(path);
  if (client instanceof pg.Client) await client.connect();
  async function query<T = Record<string, unknown>>(
    sql: string,
    args: unknown[] = [],
  ): Promise<T[]> {
    const result =
      client instanceof pg.Client
        ? await client.query(sql, args)
        : await client.query(sql, args);
    return result.rows as T[];
  }
  await query("create table if not exists migrations(version int primary key)");
  for (const version of [1, 2, 3, 4, 5, 6, 7, 8]) {
    if (
      (
        await query("select version from migrations where version=$1", [
          version,
        ])
      ).length
    )
      continue;
    const sql = await readFile(
      new URL("../migrations/00" + version + ".sql", import.meta.url),
      "utf8",
    );
    const batch =
      "begin;" + sql + "insert into migrations values(" + version + ");commit;";
    if (client instanceof pg.Client) await client.query(batch);
    else await client.exec(batch);
  }
  return {
    query,
    close: () => (client instanceof pg.Client ? client.end() : client.close()),
  };
}
export type DB = Awaited<ReturnType<typeof connect>>;
