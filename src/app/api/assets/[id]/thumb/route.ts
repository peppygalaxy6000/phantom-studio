import { assets } from "@/server/repo";
import { absPath } from "@/server/paths";
import { serveFile } from "@/server/serveFile";

export const dynamic = "force-dynamic";
/** Thumbnail if one exists (videos), else the file itself (images). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = assets.get((await params).id);
  if (!a) return new Response("Not found", { status: 404 });
  return serveFile(absPath(a.thumbPath ?? a.path), req);
}
