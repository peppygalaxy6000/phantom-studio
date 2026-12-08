// Server-sent events: streams new rows from the `events` table. The worker writes to the same DB,
// so polling the table (cheap, indexed by id) is what carries worker progress to the browser.
import { eventsSince, lastEventId } from "@/server/repo";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const since = Number(new URL(req.url).searchParams.get("since") ?? "") || lastEventId();
  const enc = new TextEncoder();
  let cursor = since;
  let timer: ReturnType<typeof setInterval>;
  let ping: ReturnType<typeof setInterval>;
  const stream = new ReadableStream({
    start(ctrl) {
      ctrl.enqueue(enc.encode(`retry: 1500\n\n`));
      timer = setInterval(() => {
        try {
          const evs = eventsSince(cursor);
          for (const e of evs) {
            cursor = e.id;
            ctrl.enqueue(enc.encode(`id: ${e.id}\ndata: ${JSON.stringify(e)}\n\n`));
          }
        } catch {
          /* db busy — try next tick */
        }
      }, 400);
      ping = setInterval(() => ctrl.enqueue(enc.encode(`: ping\n\n`)), 15000);
      req.signal.addEventListener("abort", () => {
        clearInterval(timer);
        clearInterval(ping);
        try {
          ctrl.close();
        } catch {}
      });
    },
    cancel() {
      clearInterval(timer);
      clearInterval(ping);
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", connection: "keep-alive" },
  });
}
