export type ProxyProtocol = "http" | "https";

export type PackageScripts = Record<string, string> | undefined;

export interface ProxyInfo {
  running: boolean;
  protocol: ProxyProtocol;
  host: string;
  port: number;
  target: string;
}

export interface CleanupPlan {
  stopDev: boolean;
  stopProxy: boolean;
}

export interface ResourceState {
  proxyStartedByUs: boolean;
  proxyReused: boolean;
  devStarted: boolean;
  devRunning: boolean;
  devExited: boolean;
  cleaned: boolean;
}

export interface VerificationStep {
  script: string;
  command: string[];
}

export interface DevCommand {
  label: string;
  command: string[];
}

export const VERIFICATION_SCRIPTS = [
  "check",
  "test",
  "test:tear",
  "tla:check",
  "lat:check",
  "build",
] as const;

function scriptPresent(scripts: PackageScripts, name: string): boolean {
  const value = scripts?.[name];
  return typeof value === "string" && value.trim() !== "";
}

export function planVerificationSteps(
  scripts: PackageScripts,
): VerificationStep[] {
  const steps: VerificationStep[] = [];
  for (const name of VERIFICATION_SCRIPTS) {
    if (scriptPresent(scripts, name)) {
      steps.push({ script: name, command: ["bun", "run", name] });
    }
  }
  return steps;
}

export function planDevCommand(scripts: PackageScripts): DevCommand | null {
  if (!scriptPresent(scripts, "dev")) return null;
  if (scriptPresent(scripts, "dev:portless")) {
    return {
      label: "dev:portless",
      command: ["bun", "run", "dev:portless"],
    };
  }
  if (scripts?.dev?.trim() === "portless") {
    return { label: "dev", command: ["bun", "run", "dev"] };
  }
  return { label: "portless", command: ["bunx", "portless"] };
}

export function initialResources(): ResourceState {
  return {
    proxyStartedByUs: false,
    proxyReused: false,
    devStarted: false,
    devRunning: false,
    devExited: false,
    cleaned: false,
  };
}

export function withProxyStarted(state: ResourceState): ResourceState {
  return { ...state, proxyStartedByUs: true };
}

export function withProxyReused(state: ResourceState): ResourceState {
  return { ...state, proxyReused: true };
}

export function withDevStarted(state: ResourceState): ResourceState {
  return { ...state, devStarted: true, devRunning: true };
}

export function withDevExited(state: ResourceState): ResourceState {
  return { ...state, devRunning: false, devExited: true };
}

export function cleanupPlan(state: ResourceState): CleanupPlan {
  if (state.cleaned) return { stopDev: false, stopProxy: false };
  return {
    stopDev: state.devRunning,
    stopProxy: state.proxyStartedByUs,
  };
}

export function applyCleanup(state: ResourceState): ResourceState {
  if (state.cleaned) return state;
  return { ...state, cleaned: true, devRunning: false };
}

export function buildProxyStartArgs(port: number, https: boolean): string[] {
  const tlsArgs = https ? ["--https", "--skip-trust"] : ["--no-tls"];
  return ["proxy", "start", "--port", String(port), ...tlsArgs];
}

export function buildAppUrl(
  protocol: ProxyProtocol,
  port: number,
  appName: string,
): string {
  const defaultPort = protocol === "https" ? 443 : 80;
  const suffix = port === defaultPort ? "" : `:${port}`;
  return `${protocol}://${appName}.localhost${suffix}`;
}

export function extractPortlessUrl(output: string): string | null {
  const match = /->\s+(https?:\/\/[^\s\r\n]+)/.exec(output);
  return match?.[1] ?? null;
}

export function parseDoctorReport(stdout: string): ProxyInfo {
  const start = stdout.indexOf("{");
  const end = stdout.lastIndexOf("}");
  if (start === -1 || end < start) {
    throw new Error("Portless doctor did not return JSON.");
  }
  const parsed = JSON.parse(stdout.slice(start, end + 1)) as {
    proxyTarget?: unknown;
    findings?: unknown;
  };
  const target =
    typeof parsed.proxyTarget === "string"
      ? parsed.proxyTarget
      : "https://127.0.0.1";
  const url = new URL(target);
  const protocol: ProxyProtocol = url.protocol === "http:" ? "http" : "https";
  const port = url.port ? Number(url.port) : protocol === "https" ? 443 : 80;
  const findings = Array.isArray(parsed.findings) ? parsed.findings : [];
  const running = findings.some((finding) => {
    if (typeof finding !== "object" || finding === null) return false;
    const message = (finding as { message?: unknown }).message;
    return (
      typeof message === "string" && message.startsWith("Proxy is responding")
    );
  });
  return { running, protocol, host: url.hostname, port, target };
}

export function smokePassed(
  status: number,
  body: string,
  expected?: string,
): boolean {
  if (status !== 200 || body.trim() === "") return false;
  const marker = expected?.trim() ?? "";
  return marker === "" || body.includes(marker);
}

export function tailOutput(text: string, maxChars = 4000): string {
  if (text.length <= maxChars) return text;
  if (maxChars <= 1) return "…".slice(0, Math.max(0, maxChars));
  return `…${text.slice(-(maxChars - 1))}`;
}
