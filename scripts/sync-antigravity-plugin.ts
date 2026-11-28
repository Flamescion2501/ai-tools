import { execFileSync } from 'node:child_process';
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

async function syncLogo(): Promise<void> {
	const assetsDir = path.join(ROOT_DIR, 'assets');
	await fs.mkdir(assetsDir, { recursive: true });
	await fs.copyFile(LOGO_SOURCE, path.join(assetsDir, 'logo.svg'));
	console.log('Synced assets/logo.svg');
}

async function syncSkills(): Promise<void> {
	const destRoot = path.join(ROOT_DIR, 'skills');
	const sourceSkill = path.join(TOOLS_DIR, 'skills', 'svelte-core-bestpractices');
	const destSkill = path.join(destRoot, 'svelte-core-bestpractices');

	await fs.rm(destRoot, { recursive: true, force: true });
	await fs.mkdir(destRoot, { recursive: true });
	await fs.cp(sourceSkill, destSkill, { recursive: true });
	console.log('Synced skills/svelte-core-bestpractices');
}

async function syncRules(): Promise<void> {
	const destRoot = path.join(ROOT_DIR, 'rules');
	const sourceAgentsMd = path.join(TOOLS_DIR, 'instructions', 'AGENTS.md');
	const raw = await fs.readFile(sourceAgentsMd, 'utf-8');

	await fs.rm(destRoot, { recursive: true, force: true });
	await fs.mkdir(destRoot, { recursive: true });

	const ruleContent = `---
trigger: model_decision
description: Instructions for using the Svelte MCP server tools (list-sections, get-documentation, svelte-autofixer, playground-link) when working on Svelte 5 or SvelteKit code, configuration, or questions.
---

${raw.trim()}
`;

	await fs.writeFile(path.join(destRoot, 'svelte-mcp-tools.md'), ruleContent);
	console.log('Synced rules/svelte-mcp-tools.md');
}

function transformAgent(content: string): string {
	const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
	if (!match) {
		throw new Error('Expected YAML frontmatter in tools/agents/svelte-file-editor.md');
	}

	const rawFrontmatter = match[1];
	const rawBody = match[2];

	const updatedFrontmatterLines = rawFrontmatter.split(/\r?\n/).map((line) => {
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

	updatedFrontmatterLines.push(
		'mainAgent: false',
		'subagent: true',
		'model: inherit',
		'inheritMcp: true',
	);

	const cleanedBody = rawBody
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

	return `---\n${updatedFrontmatterLines.join('\n')}\n---\n\n${cleanedBody}\n`;
}

async function syncAgents(): Promise<void> {
	const destRoot = path.join(ROOT_DIR, 'agents');
	const sourceAgent = path.join(TOOLS_DIR, 'agents', 'svelte-file-editor.md');
	const raw = await fs.readFile(sourceAgent, 'utf-8');

	await fs.rm(destRoot, { recursive: true, force: true });
	await fs.mkdir(destRoot, { recursive: true });
	await fs.writeFile(path.join(destRoot, 'svelte-file-editor.md'), transformAgent(raw));
	console.log('Synced agents/svelte-file-editor.md');
}

function bumpPatch(version: string): string {
	const parts = version.split('.');
	if (parts.length !== 3) {
		throw new Error(`Invalid semver version: ${version}`);
	}
	const [major, minor, patch] = parts;
	const nextPatch = Number(patch) + 1;
	if (!Number.isInteger(nextPatch)) {
		throw new Error(`Invalid patch number in version: ${version}`);
	}
	return `${major}.${minor}.${nextPatch}`;
}

async function maybeBumpVersion(): Promise<void> {
	const status = execFileSync(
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

	const rawManifest = await fs.readFile(MANIFEST_PATH, 'utf-8');
	const manifest = JSON.parse(rawManifest) as PluginManifest;
	const oldVersion = manifest.version;
	manifest.version = bumpPatch(oldVersion);

	await fs.writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
	console.log(`Bumped plugin version: ${oldVersion} -> ${manifest.version}`);
}

await syncLogo();
await syncSkills();
await syncRules();
await syncAgents();

if (process.argv.includes('--bump')) {
	await maybeBumpVersion();
}

console.log('Antigravity plugin sync complete');
