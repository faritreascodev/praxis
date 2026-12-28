import { openDB } from "idb";
import { complete, type Local } from "./operations";
const db = () =>
  openDB("praxis-local", 1, {
    upgrade(db) {
      db.createObjectStore("spaces");
    },
  });
let connection: ReturnType<typeof db> | undefined;
function store() {
  return (connection ??= db());
}
export function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  if (!navigator.locks) return fn();
  return navigator.locks.request("praxis:outbox", fn);
}
export const vault = {
  async active(): Promise<string | undefined> {
    return (await store()).get("spaces", "active");
  },
  async load(owner: string): Promise<Local | undefined> {
    const local: Local | undefined = await (await store()).get("spaces", owner);
    if (local) local.data = complete(local.data);
    return local;
  },
  async write(local: Local) {
    const tx = (await store()).transaction("spaces", "readwrite");
    await tx.store.put(local, local.data.owner);
    await tx.store.put(local.data.owner, "active");
    await tx.done;
  },
  async lock() {
    await (await store()).delete("spaces", "active");
  },
  async remove(owner: string) {
    const tx = (await store()).transaction("spaces", "readwrite");
    await tx.store.delete(owner);
    if ((await tx.store.get("active")) === owner)
      await tx.store.delete("active");
    await tx.done;
  },
};
