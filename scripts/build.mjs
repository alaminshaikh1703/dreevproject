import { spawnSync } from "node:child_process";
import path from "node:path";

/**
 * Cross-platform build runner that caps Rust (Rayon/Tokio), libuv, OpenMP, and Next.js
 * worker thread counts so shared-hosting Linux environments (CloudLinux / Hostnin)
 * with strict per-user process/thread limits do not crash with EAGAIN / SIGABRT.
 */
const env = {
  ...process.env,
  RAYON_NUM_THREADS: process.env.RAYON_NUM_THREADS || "1",
  TOKIO_WORKER_THREADS: process.env.TOKIO_WORKER_THREADS || "1",
  UV_THREADPOOL_SIZE: process.env.UV_THREADPOOL_SIZE || "2",
  OMP_NUM_THREADS: process.env.OMP_NUM_THREADS || "1",
  NEXT_BUILD_CPUS: process.env.NEXT_BUILD_CPUS || "1",
};

function runNode(scriptRelPath, args) {
  const scriptPath = path.resolve(process.cwd(), scriptRelPath);
  const result = spawnSync(process.execPath, [scriptPath, ...args], {
    stdio: "inherit",
    shell: false,
    env,
  });
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  if (typeof result.status === "number" && result.status !== 0) {
    process.exit(result.status);
  }
  if (result.signal) {
    console.error(`Command terminated by signal ${result.signal}`);
    process.exit(1);
  }
}

runNode("node_modules/prisma/build/index.js", ["generate"]);
runNode("node_modules/next/dist/bin/next", ["build"]);
