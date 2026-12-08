import path from "node:path";
import { testAgent } from "@/server/agent";
import { getSettings } from "@/server/repo";
import { phantomHome } from "@/server/paths";
import { body, fail, ok, route } from "@/server/http";
import type { AgentCli } from "@/lib/types";

/** POST { cli?, model? } → runs a tiny real prompt through the CLI. Takes a few seconds. */
export const POST = route(async (req: Request) => {
  const b = await body<{ cli?: AgentCli; model?: string | null }>(req).catch(() => ({}) as { cli?: AgentCli; model?: string | null });
  const cli = b.cli ?? getSettings().agentCli;
  if (!cli || !["claude", "codex", "grok"].includes(cli)) return fail("Pick an agent first.");
  const r = await testAgent(cli, b.model ?? getSettings().agentModel, path.join(phantomHome(), "work", "_agent-test"));
  return ok(r);
});
