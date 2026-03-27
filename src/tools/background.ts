import type { BackgroundTaskManager } from "../background.ts";
import type { ToolDefinition } from "../tool.ts";

export function createBgTools(
	bgManager: BackgroundTaskManager,
	executeTool: (name: string, input: unknown) => Promise<string>,
): ToolDefinition[] {
	const bgRun: ToolDefinition<{
		command: string;
		description: string;
	}> = {
		name: "bg_run",
		description:
			"Run a bash command in the background. The result will be delivered automatically when ready. Use this for long-running commands that don't need immediate results.",
		inputSchema: {
			type: "object" as const,
			properties: {
				command: {
					type: "string",
					description: "The bash command to execute in the background",
				},
				description: {
					type: "string",
					description: "Short description of this background task",
				},
			},
			required: ["command", "description"],
		},
		async execute({ command, description }) {
			const id = bgManager.spawn("bash", description, () =>
				executeTool("bash", { command }),
			);
			return `Background task bg#${id} started: ${description}`;
		},
	};

	const bgList: ToolDefinition<Record<string, never>> = {
		name: "bg_list",
		description: "List all running background tasks.",
		inputSchema: {
			type: "object" as const,
			properties: {},
			required: [],
		},
		async execute() {
			return bgManager.list();
		},
	};

	return [bgRun, bgList];
}
