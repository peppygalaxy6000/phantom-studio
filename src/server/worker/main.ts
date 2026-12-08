// Worker process entry: `tsx src/server/worker/main.ts` (started by `npm run dev` / `npm start`).
import { startWorker } from "./index";

process.env.PHANTOM_REPO ||= process.cwd();
startWorker();
