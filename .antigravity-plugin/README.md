# Svelte Antigravity Plugin

Svelte 5 and SvelteKit development plugin for Antigravity, maintained in a personal fork of [`sveltejs/ai-tools`](https://github.com/sveltejs/ai-tools).

## Bundled Components

- **MCP Server (`svelte_mcp`)**: Remote Streamable HTTP connection to `https://mcp.svelte.dev/mcp` exposing `list-sections`, `get-documentation`, `svelte-autofixer`, and `playground-link`.
- **Skill (`svelte-core-bestpractices`)**: Svelte 5 reactivity, snippets, attachments, async Svelte, and best-practice references synced from `tools/skills/svelte-core-bestpractices/`.
- **Rule (`rules/svelte-mcp-tools.md`)**: `model_decision`-triggered guidance instructing the agent how to use the Svelte MCP tools when working on Svelte 5 or SvelteKit tasks.
- **Subagent (`agents/svelte-file-editor.md`)**: Background Svelte 5 code editor (`subagent: true`, `mainAgent: false`, `model: inherit`, `inheritMcp: true`) that fetches documentation and validates components with `svelte-autofixer`.

## Maintenance & Sync

This fork tracks `sveltejs/ai-tools` (`main`) without modifying upstream files. A weekly (and manually dispatchable) GitHub Actions workflow (`.github/workflows/sync-antigravity-fork.yml`) merges `upstream/main`, runs `node scripts/sync-antigravity-plugin.ts --bump`, bumps the patch version in `.antigravity-plugin/plugin.json` when plugin files change, and pushes to `origin/main`.
