import fs from "node:fs";
import path from "node:path";
import { fail, ok, route } from "@/server/http";
import { deleteUserFormat, getFormat } from "@/server/formats";

/** GET → the format + its SKILL.md text. DELETE → remove a user-added format (built-ins can't be deleted). */
export const GET = route(async (_req: Request, { params }: { params: Promise<{ slug: string }> }) => {
  const f = getFormat((await params).slug);
  if (!f) return fail("Format not found", 404);
  return ok({ ...f, skill: fs.readFileSync(path.join(f.path, "SKILL.md"), "utf8") });
});
export const DELETE = route(async (_req: Request, { params }: { params: Promise<{ slug: string }> }) => {
  const f = getFormat((await params).slug);
  if (!f) return fail("Format not found", 404);
  if (f.builtin) return fail("Built-in formats can't be deleted.", 403);
  deleteUserFormat(f.slug);
  return ok({ ok: true });
});
