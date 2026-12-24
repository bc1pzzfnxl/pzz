import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Shared package and vendored tool versions used by the plans and skills. */

export const PZZ_PACKAGE = "@bc1pzzfnxl/pzz";

export const PORTLESS_VERSION = "0.19.0";
export const LAT_VERSION = "0.13.14";
export const ENV_STYLE_VERSION = "1.0.1";
export const TEAR_VERSION = "0.4.0";
export const VITE_PLUS_VERSION = "1.12.0";
export const TLA_VERSION = "0.0.24";
export const TLA_COMMIT = "ab47137575b5b09e072f958f225ced60b7d86086";
export const DEEPSEC_VERSION = "2.3.16";
export const WISH_VERSION = "0.2.0";
export const WISH_COMMIT = "36554dda86ea5e5c6ee8ea32b17491dfec805b32";

export const TEAR_DEPENDENCY = `@anomaly/tear@${TEAR_VERSION}`;
export const TLA_DEPENDENCY = `tla@${TLA_VERSION}`;

export const TOOL_DEPENDENCIES = {
  portless: `portless@${PORTLESS_VERSION}`,
  lat: `lat.md@${LAT_VERSION}`,
  envStyle: `env.style@${ENV_STYLE_VERSION}`,
  tear: TEAR_DEPENDENCY,
  tla: TLA_DEPENDENCY,
  vitePlus: `vite-plus@${VITE_PLUS_VERSION}`,
} as const;

/** Read the version of the running pzz package. */
export function pzzVersion(): string {
  const file = resolve(import.meta.dir, "../../package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8")) as { version?: string };
  if (!pkg.version) throw new Error("pzz package.json is missing a version");
  return pkg.version;
}
