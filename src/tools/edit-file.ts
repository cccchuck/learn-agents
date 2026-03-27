import { readFile, writeFile } from "node:fs/promises";
import type { ToolDefinition } from "../tool.ts";

export const editFileTool: ToolDefinition<{
	filePath: string;
	oldString: string;
	newString: string;
}> = {
	name: "edit_file",
	description:
		"Edit a file by replacing an exact string match. The oldString must appear exactly once in the file. Use read_file first to see the current content.",
	inputSchema: {
		type: "object" as const,
		properties: {
			filePath: {
				type: "string",
				description: "Absolute or relative path to the file",
			},
			oldString: {
				type: "string",
				description: "The exact string to find and replace",
			},
			newString: {
				type: "string",
				description: "The replacement string",
			},
		},
		required: ["filePath", "oldString", "newString"],
	},
	async execute({ filePath, oldString, newString }) {
		const content = await readFile(filePath, "utf-8");

		const count = content.split(oldString).length - 1;
		if (count === 0) {
			return "Error: oldString not found in file";
		}
		if (count > 1) {
			return `Error: oldString found ${count} times — must be unique. Provide more context to disambiguate.`;
		}

		const updated = content.replace(oldString, newString);
		await writeFile(filePath, updated, "utf-8");
		return `OK: edited ${filePath}`;
	},
};
