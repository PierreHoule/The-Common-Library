// What the service is doing. The room asks every few seconds, which also tells it that somebody is in, so that work saved for
// when nobody is there can wait.

import { ask } from "./volume.ts";

export interface Order {
  id: number; name: string; state: "planned" | "queued" | "running" | "cataloguing" | "done" | "stopped" | "cancelled"; error: string | null; kind: string; crawl: string; rule: string | null; signed: string | null; device: string | null; away: boolean;
  created: string; updated: string; estimate: { books: number; download: number; disk: number; seconds: number }; progress: Record<string, number>; collection: string | null; prefix: string | null; large: boolean; refused: string | null; cart: number;
  sample?: string[]; notes?: Record<string, number>;
}
export interface Task { kind: string; said: string; stage?: string; done: number; total: number; job?: number; note?: string }
export interface Status {
  shut: string | null; task: Task | null; waiting: string[]; past: { kind: string; said: string; error: string | null; at: number }[]; trouble: string | null; orders: Order[]; survey: { state: string; read: number; of: number } | null; surveyed: boolean; cart: number;
  storage: { used: number; left: number; warn: number; warning: boolean };
}
export const GB = 1024 ** 3;
export const under = (s: Status | null) => s?.orders?.find((o) => ["running", "cataloguing"].includes(o.state)) ?? null;
/** How far an order has come, from 0 to 1. */
export function share(o: Order) { const all = Object.values(o.progress).reduce((a, b) => a + b, 0); return all ? 1 - (o.progress.pending ?? 0) / all : 0; }

export class Wire {
  status: Status | null = null;
  /** Something is being watched, so ask more often. */
  watched: () => boolean = () => false;
  private listeners: ((s: Status, before: Status | null) => void)[] = []; private timer = 0; private asking: Promise<void> | null = null;
  on(f: (s: Status, before: Status | null) => void) { this.listeners.push(f); }
  /** Ask now. If a question is out already, wait for it and ask again, since something has just changed. */
  async now() { await this.asking; await this.ask(); }
  start() { void this.ask(); }
  private ask() {
    clearTimeout(this.timer);
    return this.asking = (async () => {
      try {
        const s = await ask<Status>("/api/works?here=1"), before = this.status;
        this.status = s;
        for (const f of this.listeners) f(s, before);
      } catch { /* The service is away. The panels say so when they are used. */ }
      const s = this.status, busy = s && (s.shut || s.task || s.survey?.state === "reading" || s.orders?.some((o) => ["queued", "running", "cataloguing"].includes(o.state)));
      this.asking = null;
      this.timer = window.setTimeout(() => void this.ask(), busy ? (this.watched() ? 1200 : 2500) : this.watched() ? 4000 : 15000);
    })();
  }
}
