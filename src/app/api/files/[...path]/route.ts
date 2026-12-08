import { absPath } from "@/server/paths";
import { serveFile } from "@/server/serveFile";

export const dynamic = "force-dynamic";
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    const rel = (await params).path.map(decodeURIComponent).join("/");
    return serveFile(absPath(rel), req, new URL(req.url).searchParams.has("download"));
  } catch {
    return new Response("Bad path", { status: 400 });
  }
}
