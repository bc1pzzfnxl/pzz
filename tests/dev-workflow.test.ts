import { describe, expect, test } from "bun:test";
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
} from "../scripts/lib/dev-workflow.ts";

describe("planVerificationSteps", () => {
  test("runs existing verification scripts in a stable order", () => {
    const steps = planVerificationSteps({
      build: "vp build",
      test: "vp test",
      "tla:check": "npx tla model.tla.ts -noTE",
      dev: "vite",
      custom: "echo hi",
    });
    expect(steps.map((step) => step.script)).toEqual([
      "test",
      "tla:check",
      "build",
    ]);
    expect(steps[0]?.command).toEqual(["bun", "run", "test"]);
  });

  test("returns an empty plan when no verification script exists", () => {
    expect(planVerificationSteps({ dev: "vite" })).toEqual([]);
    expect(planVerificationSteps(undefined)).toEqual([]);
  });

  test("keeps all known pzz scripts in order", () => {
    const steps = planVerificationSteps({
      check: "vp check",
      test: "vp test",
      "test:tear": "tear test",
      "tla:check": "tla",
      "lat:check": "lat check",
      build: "vp build",
    });
    expect(steps.map((step) => step.script)).toEqual([
      "check",
      "test",
      "test:tear",
      "tla:check",
      "lat:check",
      "build",
    ]);
  });
});

describe("planDevCommand", () => {
  test("returns null without a dev script", () => {
    expect(planDevCommand({})).toBeNull();
    expect(planDevCommand({ dev: "   " })).toBeNull();
  });

  test("prefers the pzz dev:portless script", () => {
    expect(
      planDevCommand({ dev: "next dev", "dev:portless": "portless" }),
    ).toEqual({
      label: "dev:portless",
      command: ["bun", "run", "dev:portless"],
    });
  });

  test("runs plain dev scripts through portless", () => {
    expect(planDevCommand({ dev: "next dev" })).toEqual({
      label: "portless",
      command: ["bunx", "portless"],
    });
  });

  test("uses a dev script already wired to portless directly", () => {
    expect(planDevCommand({ dev: "portless" })).toEqual({
      label: "dev",
      command: ["bun", "run", "dev"],
    });
  });
});

describe("portless helpers", () => {
  test("builds proxy start arguments for HTTP and HTTPS", () => {
    expect(buildProxyStartArgs(1355, false)).toEqual([
      "proxy",
      "start",
      "--port",
      "1355",
      "--no-tls",
    ]);
    expect(buildProxyStartArgs(1355, true)).toEqual([
      "proxy",
      "start",
      "--port",
      "1355",
      "--https",
      "--skip-trust",
    ]);
  });

  test("builds .localhost URLs with default ports omitted", () => {
    expect(buildAppUrl("http", 80, "app")).toBe("http://app.localhost");
    expect(buildAppUrl("https", 443, "app")).toBe("https://app.localhost");
    expect(buildAppUrl("http", 1355, "app")).toBe("http://app.localhost:1355");
  });

  test("extracts the URL printed by portless", () => {
    expect(
      extractPortlessUrl("noise\n  -> http://app.localhost:1355\nRunning: x"),
    ).toBe("http://app.localhost:1355");
    expect(extractPortlessUrl("no arrow here")).toBeNull();
  });

  test("parses a running and a stopped doctor report", () => {
    const running = parseDoctorReport(
      JSON.stringify({
        proxyTarget: "http://127.0.0.1:1355",
        findings: [{ message: "Proxy is responding on port 1355." }],
      }),
    );
    expect(running).toMatchObject({
      running: true,
      protocol: "http",
      host: "127.0.0.1",
      port: 1355,
    });

    const stopped = parseDoctorReport(
      JSON.stringify({
        proxyTarget: "https://127.0.0.1",
        findings: [{ message: "Proxy is not running on port 443." }],
      }),
    );
    expect(stopped).toMatchObject({
      running: false,
      protocol: "https",
      port: 443,
    });
    expect(() => parseDoctorReport("not json")).toThrow();
  });
});

describe("resource cleanup", () => {
  test("stops started proxy and running dev, never a reused proxy", () => {
    let state = initialResources();
    state = withProxyStarted(state);
    state = withDevStarted(state);
    expect(cleanupPlan(state)).toEqual({ stopDev: true, stopProxy: true });
    const cleaned = applyCleanup(state);
    expect(cleanupPlan(cleaned)).toEqual({ stopDev: false, stopProxy: false });
    expect(applyCleanup(cleaned)).toBe(cleaned);
  });

  test("leaves a reused proxy and exited dev alone", () => {
    let state = initialResources();
    state = withProxyReused(state);
    state = withDevStarted(state);
    state = withDevExited(state);
    expect(cleanupPlan(state)).toEqual({ stopDev: false, stopProxy: false });
    expect(applyCleanup(state).cleaned).toBe(true);
  });
});

describe("smoke and log helpers", () => {
  test("validates status, body and optional marker", () => {
    expect(smokePassed(200, "<html>app</html>")).toBe(true);
    expect(smokePassed(200, "   ")).toBe(false);
    expect(smokePassed(500, "<html>err</html>")).toBe(false);
    expect(smokePassed(200, "<html>pzz-vinyl</html>", "pzz-vinyl")).toBe(true);
    expect(smokePassed(200, "<html>other</html>", "pzz-vinyl")).toBe(false);
  });

  test("tails long output within the limit", () => {
    expect(tailOutput("short", 10)).toBe("short");
    expect(tailOutput("0123456789abcdef", 8)).toBe("…9abcdef");
    expect(tailOutput("abcdef", 1)).toBe("…");
  });
});
