export type Position = { id: string; x: number; y: number };
type State =
  "idle" | "loading" | "unavailable" | "ready" | "saving" | "error" | "saved";
const endpoint = "/api/v1/graph/positions";

// One instance per signed-in workspace. The queue survives navigation away from the canvas.
export class Positions {
  readonly points = new Map<string, Position>();
  private state: State = "idle";
  private listeners = new Set<() => void>();
  private pending = new Map<string, Position>();
  private sending = false;
  private disposed = false;
  snapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private publish(state: State) {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
  dispose() {
    this.disposed = true;
    this.pending.clear();
    this.points.clear();
  }
  load = async () => {
    if (this.disposed || !["idle", "unavailable"].includes(this.state)) return;
    this.publish("loading");
    try {
      const result = await fetch(endpoint, {
        signal: AbortSignal.timeout(15000),
      });
      if (!result.ok) throw Error();
      const rows: Position[] = await result.json();
      if (this.disposed) return;
      for (const row of rows) this.points.set(row.id, row);
      this.publish("ready");
    } catch {
      this.publish("unavailable");
    }
  };
  save(rows: Position[]) {
    if (this.disposed) return;
    for (const row of rows) {
      const last = this.points.get(row.id);
      if (last && last.x === row.x && last.y === row.y) continue;
      this.pending.set(row.id, row);
      this.points.set(row.id, row);
    }
    if (this.pending.size) void this.send();
  }
  send = async () => {
    if (this.disposed || this.sending || !this.pending.size) return;
    this.sending = true;
    this.publish("saving");
    try {
      while (this.pending.size && !this.disposed) {
        const batch: Position[] = [];
        for (const row of this.pending.values()) {
          batch.push(row);
          if (batch.length === 400) break;
        }
        const result = await fetch(endpoint, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(batch),
          keepalive: true,
          signal: AbortSignal.timeout(15000),
        });
        if (!result.ok) throw Error();
        for (const row of batch)
          if (this.pending.get(row.id) === row) this.pending.delete(row.id);
      }
      this.publish("saved");
    } catch {
      this.publish("error");
    } finally {
      this.sending = false;
    }
  };
}
