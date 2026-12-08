import { detectAgents } from "@/server/agent";
import { getSettings } from "@/server/repo";
import { ok, route } from "@/server/http";

/** Which agent CLIs are installed (and which one is selected). */
export const GET = route(async () => ok({ agents: detectAgents(), selected: getSettings().agentCli }));
