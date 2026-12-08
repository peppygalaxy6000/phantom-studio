import { ok, route } from "@/server/http";
import { testProvider } from "@/server/providers";

/** Cheapest real call that proves the key works (balance/account endpoints). Never a paid generation. */
export const POST = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => ok(await testProvider((await params).id)));
