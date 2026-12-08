// GET ?brandId → { messages, pending }   POST { brandId, content } → runs the agent (chat.run)   DELETE ?brandId → clear
import { chat, clearChat, jobs, brands } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";

export const GET = route(async (req: Request) => {
  const brandId = new URL(req.url).searchParams.get("brandId") || null;
  const messages = chat.list(brandId);
  const pending = jobs.list({ brandId: brandId ?? undefined, status: ["queued", "running"], limit: 20 }).filter((j) => j.kind === "chat.run");
  return ok({ messages, pending });
});

export const POST = route(async (req: Request) => {
  const b = await body<{ brandId?: string | null; content?: string }>(req);
  const content = String(b.content ?? "").trim();
  if (!content) return fail("Type a message first");
  const brandId = b.brandId && brands.get(b.brandId) ? b.brandId : null;
  const msg = chat.add({ brandId, role: "user", content, jobId: null });
  const job = jobs.enqueue("chat.run", { brandId, payload: { messageId: msg.id }, label: "Agent is thinking…" });
  chat.setJob(msg.id, job.id);
  return ok({ message: { ...msg, jobId: job.id }, job }, 201);
});

export const DELETE = route(async (req: Request) => {
  const brandId = new URL(req.url).searchParams.get("brandId") || null;
  for (const j of jobs.list({ brandId: brandId ?? undefined, status: ["queued", "running"] })) if (j.kind === "chat.run") jobs.cancel(j.id);
  clearChat(brandId);
  return ok({ ok: true });
});
