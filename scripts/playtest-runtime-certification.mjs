import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

// Use a separate cache so certifying the game won't invalidate a running dev server.
const cacheDir = await mkdtemp(join(tmpdir(), "dojo-playtest-cert-"));
let server;

try {
  server = await createServer({
    cacheDir,
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true },
    appType: "custom",
  });
  const playtest = await server.ssrLoadModule("/app/playtest.tsx");
  const report = playtest.runPlaytestRuntimeCertification();
  console.log(JSON.stringify(report, null, 2));
  if (!report.pass) {
    console.error(`Playtest runtime certification FAILED (${report.failures.length} failures)`);
    process.exitCode = 1;
  } else {
    console.error(`Playtest runtime certification PASS — ${report.behaviorallyCertifiedEffects}/${report.structuredEffects} effects behaviorally certified through Playtest/module routes; ${report.outOfModeEffects} out-of-mode; 0 route failures.`);
  }
} finally {
  await server?.close();
  await rm(cacheDir, { recursive: true, force: true }).catch(() => undefined);
}
