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
app(db).listen(4111, "127.0.0.1");
