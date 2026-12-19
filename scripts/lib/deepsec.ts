import { existsSync } from "node:fs";
import { join } from "node:path";
import { DEEPSEC_VERSION } from "./versions.ts";

export function hasDeepsecScaffold(dir: string): boolean {
  return existsSync(join(dir, ".deepsec", "deepsec.config.ts"));
}

export async function scaffoldDeepsec(dir: string): Promise<void> {
  const npx = process.platform === "win32" ? "npx.cmd" : "npx";
  let proc: Bun.Subprocess<"ignore", "pipe", "pipe">;
  try {
    proc = Bun.spawn(
      [npx, "-y", `deepsec@${DEEPSEC_VERSION}`, "init", "--scaffold-only"],
      {
        cwd: dir,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
      },
    );
  } catch {
    console.warn(
      `  warning: \`npx\` not found; skipped the \`.deepsec/\` scaffold. Run \`npx -y deepsec@${DEEPSEC_VERSION} init --scaffold-only\` manually (needs Node.js 22+ and npx).`,
    );
    return;
  }
  const [, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code !== 0) {
    const detail =
      stderr
        .trim()
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0)
        .at(-1) ?? "";
    console.warn(
      `  warning: deepsec scaffold failed${detail ? `: ${detail}` : ""}. Run \`npx -y deepsec@${DEEPSEC_VERSION} init --scaffold-only\` manually.`,
    );
    return;
  }
  if (!hasDeepsecScaffold(dir)) {
    console.warn(
      `  warning: deepsec scaffold finished without \`.deepsec/deepsec.config.ts\`; run \`npx -y deepsec@${DEEPSEC_VERSION} init --scaffold-only\` manually.`,
    );
    return;
  }
  console.log(
    "  scaffolded .deepsec/ (deepsec init --scaffold-only; no login or AI scan ran)",
  );
}
