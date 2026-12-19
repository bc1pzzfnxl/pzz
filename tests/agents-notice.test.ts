import { describe, expect, test } from "bun:test";
import {
  hasManagedBlock,
  isLegacyPzzFile,
  managedBlockStatus,
  migrateLegacyAgents,
  NOTICE_BEGIN,
  NOTICE_END,
  type NoticeTools,
  renderToolboxNotice,
  upsertManagedBlock,
} from "../scripts/lib/agents-notice.ts";

const tools: NoticeTools = {
  portless: true,
  lat: true,
  envStyle: true,
  tear: true,
  tla: true,
  wish: true,
  deepsec: true,
};

describe("renderToolboxNotice", () => {
  test("renders a short managed block with active tools only", () => {
    const notice = renderToolboxNotice(tools, "root");
    expect(notice.startsWith(NOTICE_BEGIN)).toBe(true);
    expect(notice.endsWith(NOTICE_END)).toBe(true);
    expect(notice).toContain("bunx @bc1pzzfnxl/pzz init");
    expect(notice).toContain("bun run pzz:update");
    expect(notice).toContain("pzz-portless");
    expect(notice).toContain("pzz-lat");
    expect(notice).toContain("pzz-env-style");
    expect(notice).toContain("pzz-tear");
    expect(notice).toContain("pzz-tla");
    expect(notice).toContain("pzz-wish");
    expect(notice).toContain("pzz-deepsec");
    expect(notice).not.toContain("pzz-logo");
    expect(notice).not.toContain("workspace subdirectory");
    expect(Buffer.byteLength(notice, "utf8")).toBeLessThan(4096);
  });

  test("omits disabled tools and mentions skipped repo-level tools in a subdir", () => {
    const notice = renderToolboxNotice(
      {
        ...tools,
        lat: false,
        envStyle: false,
        wish: false,
        deepsec: false,
      },
      "subdir",
    );
    expect(notice).toContain("pzz-portless");
    expect(notice).toContain("pzz-tear");
    expect(notice).toContain("pzz-tla");
    expect(notice).not.toContain("pzz-lat");
    expect(notice).not.toContain("pzz-env-style");
    expect(notice).not.toContain("pzz-wish");
    expect(notice).not.toContain("pzz-deepsec");
    expect(notice).toContain("workspace subdirectory");
    expect(notice).toContain("repository root");
  });
});

describe("upsertManagedBlock", () => {
  const notice = renderToolboxNotice(tools, "root");

  test("creates a new AGENTS.md with the notice", () => {
    const result = upsertManagedBlock(null, notice, { title: "AGENTS.md" });
    expect(result.status).toBe("created");
    expect(result.content).toStartWith(`# AGENTS.md\n\n${NOTICE_BEGIN}`);
    expect(hasManagedBlock(result.content)).toBe(true);
  });

  test("appends the block to existing user content", () => {
    const existing = "# AGENTS\n\nCustom instructions.\n";
    const result = upsertManagedBlock(existing, notice);
    expect(result.status).toBe("updated");
    expect(result.content.startsWith(existing)).toBe(true);
    expect(result.content).toContain(notice);
    expect(managedBlockStatus(result.content, notice)).toBe("unchanged");
  });

  test("updates only between the markers and preserves surrounding text", () => {
    const first = upsertManagedBlock("# AGENTS\n\nTop user text.\n", notice);
    const updated = first.content.replace(
      notice,
      `${NOTICE_BEGIN}\nold\n${NOTICE_END}`,
    );
    const newer = renderToolboxNotice({ ...tools, deepsec: false }, "root");
    const result = upsertManagedBlock(updated, newer);
    expect(result.status).toBe("updated");
    expect(result.content).toContain("Top user text.");
    expect(result.content).toContain(newer);
    expect(result.content).not.toContain(`${NOTICE_BEGIN}\nold\n${NOTICE_END}`);
  });

  test("reports malformed or duplicated markers without editing", () => {
    const broken = `${NOTICE_BEGIN}\n${NOTICE_END}\n${NOTICE_BEGIN}\n`;
    const result = upsertManagedBlock(broken, notice);
    expect(result.status).toBe("conflict");
    expect(result.content).toBe(broken);
    const reversed = `${NOTICE_END}\n${NOTICE_BEGIN}\n`;
    expect(upsertManagedBlock(reversed, notice).status).toBe("conflict");
    expect(managedBlockStatus(broken, notice)).toBe("conflict");
  });
});

describe("legacy AGENTS.md migration", () => {
  const oldTemplate = [
    "# AGENTS.md",
    "",
    "Repository-level guidance for agents. It adds to the global `AGENTS.md`.",
    "",
    "- This repo is managed by pzz. Use the matching `pzz-*` skill in `.agents/skills/` before acting on a tool; `pzz init` only adds missing files and never overwrites user work. Do not assume a disabled tool is installed.",
    "- After `bun run pzz:update`, run `bun run pzz:init` (preview with `--dry-run`) to apply new dependencies and scaffolds.",
    "- portless: when `portless` is installed, use the `pzz-portless` skill.",
    "- lat.md: when `lat.md/` exists, read sections.",
    "- env.style: when `env.style` is installed, use the `pzz-env-style` skill.",
    "- Tear: when `@anomaly/tear` is installed, use the `pzz-tear` skill.",
    "- Deepsec: when `.deepsec/` exists, use the `pzz-deepsec` skill.",
    "- Wish: use the `pzz-wish` skill.",
    "- When `docs/agents/` exists, it configures the issue tracker.",
    "- In a workspace subdirectory, run `bun run pzz:init` at the repository root.",
    "- Run the project's checks before finishing.",
    "",
    "## Wish programming",
    "",
    "Wish snippet.",
    "",
  ].join("\n");
  const notice = renderToolboxNotice(tools, "root");

  test("recognizes and migrates the clean 0.14 template", () => {
    expect(isLegacyPzzFile(oldTemplate)).toBe(true);
    const migration = migrateLegacyAgents(oldTemplate, notice);
    expect(migration.matched).toBe(true);
    expect(migration.clean).toBe(true);
    expect(migration.content).toContain(notice);
    expect(migration.content).toContain("## Wish programming");
    expect(migration.content).toContain("Wish snippet.");
    expect(migration.content).not.toContain("This repo is managed by pzz.");
    expect(upsertManagedBlock(migration.content, notice).status).toBe(
      "unchanged",
    );
  });

  test("leaves user-edited legacy files alone and appends the block", () => {
    const edited = oldTemplate.replace(
      "- Run the project's checks before finishing.",
      "- Run the project's checks before finishing.\n- My custom rule.",
    );
    const migration = migrateLegacyAgents(edited, notice);
    expect(migration.matched).toBe(true);
    expect(migration.clean).toBe(false);
    expect(migration.content).toBe(edited);
    const result = upsertManagedBlock(edited, notice);
    expect(result.status).toBe("updated");
    expect(result.content).toContain("- My custom rule.");
    expect(result.content).toContain(notice);
  });
});
