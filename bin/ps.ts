// `phantom` — the studio tool agents call. Run: npx tsx bin/ps.ts <command> …  (see docs/TOOL.md)
import path from "node:path";

process.env.PHANTOM_REPO ||= path.resolve(__dirname, "..");

void (async () => {
  const { runTool } = await import("../src/server/tool/index");
  process.exitCode = await runTool(process.argv.slice(2));
})();
