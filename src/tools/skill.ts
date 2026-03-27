import { getSkillBody, type SkillMeta } from "../skill.ts";
import type { ToolDefinition } from "../tool.ts";

export function createSkillTool(
	skills: Map<string, SkillMeta>,
): ToolDefinition<{ name: string }> {
	return {
		name: "use_skill",
		description:
			"Load a skill by name. Returns the full skill prompt to guide your behavior for the task.",
		inputSchema: {
			type: "object" as const,
			properties: {
				name: {
					type: "string",
					description: "The skill name to load",
				},
			},
			required: ["name"],
		},
		async execute({ name }) {
			const skill = skills.get(name);
			if (!skill) {
				const available = [...skills.keys()].join(", ");
				return `Error: skill "${name}" not found. Available: ${available}`;
			}
			return await getSkillBody(skill);
		},
	};
}
