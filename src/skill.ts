import { readdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";

export interface SkillMeta {
	name: string;
	description: string;
	filePath: string;
}

function parseFrontmatter(content: string): {
	meta: Record<string, string>;
	body: string;
} {
	const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
	if (!match) return { meta: {}, body: content };

	const meta = parseYaml(match[1] ?? "") ?? {};
	return { meta, body: match[2] ?? "" };
}

async function scanDir(dir: string): Promise<SkillMeta[]> {
	const skills: SkillMeta[] = [];
	let entries: string[];
	try {
		entries = await readdir(dir);
	} catch {
		return skills;
	}

	for (const entry of entries) {
		if (entry.startsWith(".")) continue;
		const filePath = join(dir, entry, "SKILL.md");
		try {
			const content = await readFile(filePath, "utf-8");
			const { meta } = parseFrontmatter(content);
			if (meta.name && meta.description) {
				skills.push({
					name: meta.name,
					description: meta.description,
					filePath,
				});
			}
		} catch {
			// No SKILL.md, skip
		}
	}
	return skills;
}

export async function loadSkills(): Promise<Map<string, SkillMeta>> {
	const home = homedir();
	const globalDirs = [
		join(home, ".agent", "skills"),
		join(home, ".claude", "skills"),
	];
	const projectDir = join(process.cwd(), ".agents", "skills");

	const map = new Map<string, SkillMeta>();

	// Global first (lower priority)
	for (const dir of globalDirs) {
		for (const skill of await scanDir(dir)) {
			map.set(skill.name, skill);
		}
	}

	// Project overrides global
	for (const skill of await scanDir(projectDir)) {
		map.set(skill.name, skill);
	}

	return map;
}

export async function getSkillBody(skill: SkillMeta): Promise<string> {
	const content = await readFile(skill.filePath, "utf-8");
	const { body } = parseFrontmatter(content);
	return body;
}

export function skillListSummary(skills: Map<string, SkillMeta>): string {
	if (skills.size === 0) return "";
	const lines = [...skills.values()].map(
		(s) => `- ${s.name}: ${s.description}`,
	);
	return `Available skills:\n${lines.join("\n")}`;
}
