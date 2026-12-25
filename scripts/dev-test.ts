import { existsSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import {
  applyCleanup,
  buildAppUrl,
  buildProxyStartArgs,
  cleanupPlan,
  extractPortlessUrl,
  initialResources,
  parseDoctorReport,
  planDevCommand,
  planVerificationSteps,
  smokePassed,
  tailOutput,
  withDevExited,
  withDevStarted,
  withProxyReused,
  withProxyStarted,
  type ProxyInfo,
  type ResourceState,
} from "./lib/dev-workflow.ts";

type Args = {
  dir: string;
  help: boolean;
};

type PackageJson = {
  name?: unknown;
  scripts?: Record<string, string>;
  portless?: { name?: unknown };
};

const usage = `Usage: pzz dev-test [dir] [options]

Run the project's existing verification scripts, then start the dev server
through portless and smoke-test its .localhost URL.

Scripts run in order when present:
  check, test, test:tear, tla:check, lat:check, build
Then the workflow reuses a running portless proxy or starts an unprivileged
one, launches the dev command through portless, and checks the URL.

Environment:
  PORTLESS_PORT         Proxy port when pzz starts the proxy (default 1355)
  PORTLESS_HTTPS=1      Use HTTPS when pzz starts the proxy (default HTTP)
  DEV_TEST_TIMEOUT_MS   Dev server readiness timeout (default 30000)
  DEV_TEST_EXPECT       Optional text that must appear in the smoke response

Options:
  --help, -h            Show this help`;

function parseArgs(argv: string[]): Args {
  const args: Args = { dir: ".", help: false };
  let target = "";
  for (const arg of argv) {
    switch (arg) {
      case "--help":
      case "-h":
        args.help = true;
        break;
      default:
        if (arg.startsWith("-")) throw new Error(`unknown option ${arg}`);
        if (target) throw new Error("only one target directory is supported");
        target = arg;
    }
  }
  if (target) args.dir = target;
  return args;
}

function cleanEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  env.FORCE_COLOR = "0";
  env.NO_COLOR = "1";
  return env;
}

function log(message: string): void {
  console.log(`[pzz dev-test] ${message}`);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function capture(
  command: string[],
  cwd: string,
): Promise<{ code: number; stdout: string; stderr: string }> {
  const proc = Bun.spawn(command, {
    cwd,
    env: cleanEnv(),
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { code, stdout, stderr };
}

async function runInherited(
  label: string,
  command: string[],
  cwd: string,
): Promise<void> {
  log(label);
  const proc = Bun.spawn(command, {
    cwd,
    env: cleanEnv(),
    stdin: "ignore",
    stdout: "inherit",
    stderr: "inherit",
  });
  const code = await proc.exited;
  if (code !== 0) {
    throw new Error(`${label} exited with code ${code}.`);
  }
}

async function runPortless(
  args: string[],
  cwd: string,
): Promise<{ code: number; stdout: string; stderr: string }> {
  return capture(["bunx", "portless", ...args], cwd);
}

async function readProxyInfo(cwd: string): Promise<ProxyInfo> {
  const result = await runPortless(["doctor", "--json"], cwd);
  if (result.code !== 0) {
    throw new Error(
      `portless doctor failed with code ${result.code}: ${tailOutput(result.stderr || result.stdout)}`,
    );
  }
  return parseDoctorReport(result.stdout);
}

function readJsonFile(file: string): Record<string, unknown> | null {
  if (!existsSync(file)) return null;
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function resolveAppName(dir: string, pkg: PackageJson): string {
  for (const file of ["portless.json", join(".config", "portless.json")]) {
    const config = readJsonFile(join(dir, file));
    if (typeof config?.name === "string" && config.name.trim() !== "") {
      return config.name.trim();
    }
  }
  const portless = pkg.portless;
  if (
    typeof portless === "object" &&
    portless !== null &&
    typeof portless.name === "string" &&
    portless.name.trim() !== ""
  ) {
    return portless.name.trim();
  }
  if (typeof pkg.name === "string" && pkg.name.trim() !== "") {
    return pkg.name.trim().replace(/^@[^/]+\//, "");
  }
  return basename(dir);
}

function readPackage(dir: string): PackageJson {
  const file = join(dir, "package.json");
  if (!existsSync(file)) {
    throw new Error(`No package.json in ${dir}. Scaffold the app first.`);
  }
  const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error(`Invalid package.json in ${dir}.`);
  }
  return parsed as PackageJson;
}

async function waitForHttpReady(options: {
  url: () => string;
  isAlive: () => boolean;
  output: () => string;
  timeoutMs: number;
  expected?: string;
}): Promise<string> {
  const started = Date.now();
  let lastError = "no response yet";
  while (Date.now() - started < options.timeoutMs) {
    if (!options.isAlive()) {
      throw new Error(
        `dev server exited before becoming ready.\n${tailOutput(options.output())}`,
      );
    }
    const target = options.url();
    try {
      const response = await fetch(target, {
        signal: AbortSignal.timeout(2000),
      });
      const body = await response.text();
      if (smokePassed(response.status, body, options.expected)) {
        return target;
      }
      lastError = `HTTP ${response.status}, unexpected response body`;
    } catch (error) {
      lastError = errorMessage(error);
    }
    await Bun.sleep(250);
  }
  throw new Error(
    `timed out after ${options.timeoutMs}ms waiting for ${options.url()} (${lastError}).\n${tailOutput(options.output())}`,
  );
}

export async function runDevTest(argv: string[]): Promise<void> {
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(`pzz dev-test: ${errorMessage(error)}`);
    console.error(usage);
    process.exitCode = 1;
    return;
  }
  if (args.help) {
    console.log(usage);
    return;
  }

  const dir = resolve(args.dir);
  let pkg: PackageJson;
  try {
    pkg = readPackage(dir);
  } catch (error) {
    console.error(`pzz dev-test: ${errorMessage(error)}`);
    process.exitCode = 1;
    return;
  }
  const devCommand = planDevCommand(pkg.scripts);
  if (!devCommand) {
    console.error(
      "pzz dev-test: No `dev` script in package.json. Add one before running the workflow.",
    );
    process.exitCode = 1;
    return;
  }

  const timeoutMs = Number(process.env.DEV_TEST_TIMEOUT_MS ?? 30_000);
  const expected = process.env.DEV_TEST_EXPECT ?? "";
  const proxyPort = Number(process.env.PORTLESS_PORT ?? 1355);
  const proxyHttps = process.env.PORTLESS_HTTPS === "1";
  const steps = planVerificationSteps(pkg.scripts);
  const totalSteps = steps.length + 1;

  let resources: ResourceState = initialResources();
  let devLog = "";
  let discoveredUrl: string | null = null;
  let dev: Bun.Subprocess<"ignore", "pipe", "pipe"> | null = null;
  let cleanupPromise: Promise<void> | null = null;
  let stopping = false;

  const cleanup = (): Promise<void> => {
    cleanupPromise ??= (async () => {
      const plan = cleanupPlan(resources);
      resources = applyCleanup(resources);
      if (plan.stopDev && dev) {
        log("stopping dev server");
        try {
          dev.kill("SIGTERM");
          const exited = await Promise.race([
            dev.exited.then(() => true),
            Bun.sleep(3000).then(() => false),
          ]);
          if (!exited) {
            dev.kill("SIGKILL");
            await dev.exited;
          }
        } catch (error) {
          console.error(
            `[pzz dev-test] could not stop dev server: ${errorMessage(error)}`,
          );
        }
      }
      if (plan.stopProxy) {
        log("stopping portless proxy");
        const stopped = await runPortless(["proxy", "stop"], dir);
        if (stopped.code !== 0) {
          console.error(
            `[pzz dev-test] could not stop portless proxy: ${tailOutput(stopped.stderr || stopped.stdout)}`,
          );
        }
      }
    })();
    return cleanupPromise;
  };

  const signalHandlers: Array<["SIGINT" | "SIGTERM", () => void]> = [];
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    const handler = (): void => {
      if (stopping) return;
      stopping = true;
      console.error(`\n[pzz dev-test] ${signal} received, cleaning up...`);
      void cleanup().finally(() => process.exit(130));
    };
    process.on(signal, handler);
    signalHandlers.push([signal, handler]);
  }

  try {
    log(`pzz dev-test ${dir}`);
    log(
      steps.length > 0
        ? `verification pipeline: ${steps.map((step) => step.script).join(", ")}`
        : "verification pipeline: no verification scripts found",
    );
    for (const [index, step] of steps.entries()) {
      await runInherited(
        `${index + 1}/${totalSteps} ${step.script}`,
        step.command,
        dir,
      );
    }

    let proxy: ProxyInfo;
    const existing = await readProxyInfo(dir);
    if (existing.running) {
      resources = withProxyReused(resources);
      proxy = existing;
      log(`using existing portless proxy at ${proxy.target}`);
    } else {
      log(
        `starting portless proxy on :${proxyPort} (${proxyHttps ? "https" : "http"})`,
      );
      const started = await runPortless(
        buildProxyStartArgs(proxyPort, proxyHttps),
        dir,
      );
      if (started.code !== 0) {
        throw new Error(
          `portless proxy start failed with code ${started.code}: ${tailOutput(started.stderr || started.stdout)}`,
        );
      }
      resources = withProxyStarted(resources);
      proxy = await readProxyInfo(dir);
      if (!proxy.running) {
        throw new Error(
          "portless proxy did not report as running after start.",
        );
      }
    }

    const appName = resolveAppName(dir, pkg);
    const appendLog = (chunk: string): void => {
      devLog = `${devLog}${chunk}`.slice(-16_000);
      discoveredUrl ??= extractPortlessUrl(devLog);
    };

    log(
      `${totalSteps}/${totalSteps} starting dev server through portless (${devCommand.label}) for "${appName}"`,
    );
    dev = Bun.spawn(devCommand.command, {
      cwd: dir,
      env: cleanEnv(),
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    });
    resources = withDevStarted(resources);
    const spawnedDev = dev;
    void spawnedDev.exited.then(() => {
      resources = withDevExited(resources);
    });

    const pump = async (
      stream: ReadableStream<Uint8Array> | null | undefined,
    ): Promise<void> => {
      if (!stream) return;
      const reader = stream.getReader();
      const decoder = new TextDecoder();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          appendLog(decoder.decode(value, { stream: true }));
        }
        const rest = decoder.decode();
        if (rest !== "") appendLog(rest);
      } catch {
        // The stream closes when the dev process is terminated during cleanup.
      }
    };
    void pump(spawnedDev.stdout);
    void pump(spawnedDev.stderr);

    const fallbackUrl = buildAppUrl(proxy.protocol, proxy.port, appName);
    const readyUrl = await waitForHttpReady({
      url: () => discoveredUrl ?? fallbackUrl,
      isAlive: () => spawnedDev.exitCode === null,
      output: () => devLog,
      timeoutMs,
      expected,
    });
    const response = await fetch(readyUrl, {
      signal: AbortSignal.timeout(3000),
    });
    const body = await response.text();
    if (!smokePassed(response.status, body, expected)) {
      throw new Error(
        `smoke test failed for ${readyUrl}: HTTP ${response.status}${expected ? `, marker "${expected}" missing` : ""}.`,
      );
    }
    log(
      `smoke OK: ${readyUrl} (HTTP 200${expected ? `, marker "${expected}"` : ""})`,
    );
    log("all checks passed");
  } catch (error) {
    process.exitCode = 1;
    console.error(`[pzz dev-test] FAILED: ${errorMessage(error)}`);
    if (devLog !== "") {
      console.error("--- dev server output ---");
      console.error(tailOutput(devLog));
      console.error("-------------------------");
    }
  } finally {
    await cleanup();
    for (const [signal, handler] of signalHandlers) {
      process.off(signal, handler);
    }
  }
}
