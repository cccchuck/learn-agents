import type Anthropic from "@anthropic-ai/sdk";
import { Agent } from "../agent.ts";
import type { ToolDefinition } from "../tool.ts";

export function createAgentTool(
	client: Anthropic,
	model: string,
	childTools: ToolDefinition[],
): ToolDefinition<{ prompt: string; description: string }> {
	return {
		name: "spawn_agent",
		description:
			"Spawn a subagent to handle a task independently. The subagent has its own conversation context and access to tools (bash, read_file, edit_file, todo_write). Use this for tasks that benefit from isolated focus, like researching a topic, reviewing code, or performing multi-step file operations.",
		inputSchema: {
			type: "object" as const,
			properties: {
				prompt: {
					type: "string",
					description: "The task for the subagent to perform",
				},
				description: {
					type: "string",
					description:
						"A short (3-5 word) description of what the subagent will do",
				},
			},
			required: ["prompt", "description"],
		},
		async execute({ prompt, description }) {
			console.log(`\n> [spawn_agent] ${description}`);

			const agent = new Agent({
				client,
				model,
				systemPrompt:
					"You are a focused subagent. Complete the given task concisely and return your findings. Do not ask questions — work with what you have.",
				tools: childTools,
			});

			return await agent.run(prompt);
		},
	};
}
