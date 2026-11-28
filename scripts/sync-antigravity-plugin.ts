import { execFileSync as exec_file_sync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

interface PluginManifest {
	version: string;
	[key: string]: unknown;
}

const ROOT_DIR = process.cwd();
const TOOLS_DIR = path.join(ROOT_DIR, 'tools');
const LOGO_SOURCE = path.join(ROOT_DIR, 'apps', 'mcp-remote', 'static', 'logo.svg');
const MANIFEST_PATH = path.join(ROOT_DIR, '.antigravity-plugin', 'plugin.json');

async function sync_logo(): Promise<void> {
	const assets_dir = path.join(ROOT_DIR, 'assets');
	await fs.mkdir(assets_dir, { recursive: true });
	await fs.copyFile(LOGO_SOURCE, path.join(assets_dir, 'logo.svg'));
	console.log('Synced assets/logo.svg');
}

async function sync_skills(): Promise<void> {
	const dest_root = path.join(ROOT_DIR, 'skills');
	const source_skill = path.join(TOOLS_DIR, 'skills', 'svelte-core-bestpractices');
	const dest_skill = path.join(dest_root, 'svelte-core-bestpractices');

	await fs.rm(dest_root, { recursive: true, force: true });
	await fs.mkdir(dest_root, { recursive: true });
	await fs.cp(source_skill, dest_skill, { recursive: true });
	console.log('Synced skills/svelte-core-bestpractices');
}

async function sync_rules(): Promise<void> {
	const dest_root = path.join(ROOT_DIR, 'rules');
	const source_agents_md = path.join(TOOLS_DIR, 'instructions', 'AGENTS.md');
	const raw = await fs.readFile(source_agents_md, 'utf-8');

	await fs.rm(dest_root, { recursive: true, force: true });
	await fs.mkdir(dest_root, { recursive: true });

	const rule_content = `---
trigger: model_decision
description: Instructions for using the Svelte MCP server tools (list-sections, get-documentation, svelte-autofixer, playground-link) when working on Svelte 5 or SvelteKit code, configuration, or questions.
---

${raw.trim()}
`;

	await fs.writeFile(path.join(dest_root, 'svelte-mcp-tools.md'), rule_content);
	console.log('Synced rules/svelte-mcp-tools.md');
}

function transform_agent(content: string): string {
	const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
	if (!match) {
		throw new Error('Expected YAML frontmatter in tools/agents/svelte-file-editor.md');
	}

	const raw_frontmatter = match[1];
	const raw_body = match[2];

	const updated_frontmatter_lines = raw_frontmatter.split(/\r?\n/).map((line) => {
		if (!line.startsWith('description:')) {
			return line;
		}
		const cleaned = line
			.replace(/\s*or the `svelte-code-writer` skill if they are available/g, '')
			.replace(/\s+from the MCP server\./g, ' from the Svelte MCP server.')
			.replace(/\s{2,}/g, ' ')
			.trimEnd();
		return cleaned;
	});

	updated_frontmatter_lines.push(
		'mainAgent: false',
		'subagent: true',
		'model: inherit',
		'inheritMcp: true',
	);

	const cleaned_body = raw_body
		.replace(
			/^If the MCP tools are not available you can use the `svelte-code-writer` skill to learn how to use the `@sveltejs\/mcp` cli to access the same tools\.\s*$/gm,
			'',
		)
		.replace(
			/^If the skill is not available you can run `npx @sveltejs\/mcp@latest -y --help` to learn how to use it\.\s*$/gm,
			'',
		)
		.replace(/\n{3,}/g, '\n\n')
		.trim();

	return `---\n${updated_frontmatter_lines.join('\n')}\n---\n\n${cleaned_body}\n`;
}

async function sync_agents(): Promise<void> {
	const dest_root = path.join(ROOT_DIR, 'agents');
	const source_agent = path.join(TOOLS_DIR, 'agents', 'svelte-file-editor.md');
	const raw = await fs.readFile(source_agent, 'utf-8');

	await fs.rm(dest_root, { recursive: true, force: true });
	await fs.mkdir(dest_root, { recursive: true });
	await fs.writeFile(path.join(dest_root, 'svelte-file-editor.md'), transform_agent(raw));
	console.log('Synced agents/svelte-file-editor.md');
}

function bump_patch(version: string): string {
	const parts = version.split('.');
	if (parts.length !== 3) {
		throw new Error(`Invalid semver version: ${version}`);
	}
	const [major, minor, patch] = parts;
	const next_patch = Number(patch) + 1;
	if (!Number.isInteger(next_patch)) {
		throw new Error(`Invalid patch number in version: ${version}`);
	}
	return `${major}.${minor}.${next_patch}`;
}

async function maybe_bump_version(): Promise<void> {
	const status = exec_file_sync(
		'git',
		[
			'status',
			'--porcelain',
			'--',
			'skills',
			'agents',
			'rules',
			'assets',
			'mcp_config.json',
			'.antigravity-plugin/README.md',
		],
		{ cwd: ROOT_DIR, encoding: 'utf-8' },
	).trim();

	if (!status) {
		console.log('No Antigravity plugin changes detected, skipping version bump');
		return;
	}

	const raw_manifest = await fs.readFile(MANIFEST_PATH, 'utf-8');
	const manifest = JSON.parse(raw_manifest) as PluginManifest;
	const old_version = manifest.version;
	manifest.version = bump_patch(old_version);

	await fs.writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, '\t')}\n`);
	console.log(`Bumped plugin version: ${old_version} -> ${manifest.version}`);
}

await sync_logo();
await sync_skills();
await sync_rules();
await sync_agents();

if (process.argv.includes('--bump')) {
	await maybe_bump_version();
}

console.log('Antigravity plugin sync complete');
