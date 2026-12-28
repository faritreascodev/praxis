import { app } from "./app.ts";
import { connect } from "./db.ts";
import { provision } from "./auth.ts";
const db = await connect("", "memory://");
await provision(db, {
  email: "test@example.org",
  password: process.env.TEST_PASSWORD,
});
await provision(db, {
  email: "brain@example.org",
  password: process.env.TEST_PASSWORD,
});
await provision(db, {
  email: "map@example.org",
  password: process.env.TEST_PASSWORD,
});
await provision(db, {
  email: "versions@example.org",
  password: process.env.TEST_PASSWORD,
});
await provision(db, {
  email: "positions@example.org",
  password: process.env.TEST_PASSWORD,
});
await provision(db, {
  email: "money@example.org",
  password: process.env.TEST_PASSWORD,
});
for (const email of ["debts@example.org", "sync@example.org"])
  await provision(db, { email, password: process.env.TEST_PASSWORD });
await provision(db, {
  email: "life@example.org",
  password: process.env.TEST_PASSWORD,
});
if (process.env.FIXTURE_PORT)
  for (const engine of ["chromium", "firefox", "webkit"])
    for (const prefix of ["", "debts-"])
      await provision(db, {
        email: prefix + engine + "@example.org",
        password: process.env.TEST_PASSWORD,
      });
app(db).listen(Number(process.env.FIXTURE_PORT || 4111), "127.0.0.1");
