import { connect } from "./db.ts";
import { app } from "./app.ts";
const db = await connect();
app(db).listen(4100, process.env.HOST_API || "127.0.0.1", () =>
  console.log("API 4100"),
);
