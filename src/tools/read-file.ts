import { readFile } from "node:fs/promises";
import type { ToolDefinition } from "../tool.ts";

export const readFileTool: ToolDefinition<{
	filePath: string;
	offset?: number;
	limit?: number;
}> = {
	name: "read_file",
	description:
		"Read the contents of a file. Supports optional offset (1-based line number) and limit (number of lines) for reading portions of large files.",
	inputSchema: {
		type: "object" as const,
		properties: {
			filePath: {
				type: "string",
				description: "Absolute or relative path to the file",
			},
			offset: {
				type: "number",
				description: "Start reading from this line number (1-based)",
			},
			limit: {
				type: "number",
				description: "Maximum number of lines to read",
			},
		},
		required: ["filePath"],
	},
	async execute({ filePath, offset, limit }) {
		const content = await readFile(filePath, "utf-8");
		let lines = content.split("\n");

		const start = offset ? offset - 1 : 0;
		if (limit) {
			lines = lines.slice(start, start + limit);
		} else if (offset) {
			lines = lines.slice(start);
		}

		const numbered = lines.map((line, i) => `${start + i + 1}\t${line}`);
		return numbered.join("\n");
	},
};
