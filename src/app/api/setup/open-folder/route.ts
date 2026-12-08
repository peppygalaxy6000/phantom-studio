// POST → opens PHANTOM_HOME in Finder / Explorer / the Linux file manager.
import fs from "node:fs";
import { spawn } from "node:child_process";
import { phantomHome } from "@/server/paths";
import { ok, route } from "@/server/http";

export const POST = route(async () => {
  const home = phantomHome();
  fs.mkdirSync(home, { recursive: true });
  const cmd = process.platform === "darwin" ? "open" : process.platform === "win32" ? "explorer" : "xdg-open";
  spawn(cmd, [home], { detached: true, stdio: "ignore" }).unref();
  return ok({ ok: true, path: home });
});
