import { connect } from "./db.ts";
import { provision } from "./auth.ts";
const db = await connect();
try {
  await provision(db, {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  console.log("Cuenta creada");
} finally {
  await db.close();
}
