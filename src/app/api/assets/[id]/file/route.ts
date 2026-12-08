import { assets } from "@/server/repo";
import { absPath } from "@/server/paths";
import { serveFile } from "@/server/serveFile";

export const dynamic = "force-dynamic";
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = assets.get((await params).id);
  if (!a) return new Response("Not found", { status: 404 });
  return serveFile(absPath(a.path), req, new URL(req.url).searchParams.has("download"));
}
