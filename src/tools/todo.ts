import type { ToolDefinition } from "../tool.ts";

interface TodoItem {
	id: number;
	content: string;
	status: "pending" | "in_progress" | "completed";
}

let nextId = 1;
const todos: Map<number, TodoItem> = new Map();

export const todoWriteTool: ToolDefinition<{
	action: "add" | "update" | "remove" | "list";
	id?: number;
	content?: string;
	status?: TodoItem["status"];
}> = {
	name: "todo_write",
	description:
		"Manage a todo list. Actions: add (requires content), update (requires id, optional content/status), remove (requires id), list (no params).",
	inputSchema: {
		type: "object" as const,
		properties: {
			action: {
				type: "string",
				enum: ["add", "update", "remove", "list"],
				description: "The action to perform",
			},
			id: {
				type: "number",
				description: "The todo item ID (for update/remove)",
			},
			content: {
				type: "string",
				description: "The todo content (for add/update)",
			},
			status: {
				type: "string",
				enum: ["pending", "in_progress", "completed"],
				description: "The todo status (for update)",
			},
		},
		required: ["action"],
	},
	async execute({ action, id, content, status }) {
		switch (action) {
			case "add": {
				if (!content) return "Error: content is required for add";
				const item: TodoItem = { id: nextId++, content, status: "pending" };
				todos.set(item.id, item);
				return `Added todo #${item.id}: ${item.content}`;
			}
			case "update": {
				if (!id) return "Error: id is required for update";
				const item = todos.get(id);
				if (!item) return `Error: todo #${id} not found`;
				if (content) item.content = content;
				if (status) item.status = status;
				return `Updated todo #${id}: [${item.status}] ${item.content}`;
			}
			case "remove": {
				if (!id) return "Error: id is required for remove";
				if (!todos.delete(id)) return `Error: todo #${id} not found`;
				return `Removed todo #${id}`;
			}
			case "list": {
				if (todos.size === 0) return "No todos.";
				const lines = [...todos.values()].map(
					(t) => `#${t.id} [${t.status}] ${t.content}`,
				);
				return lines.join("\n");
			}
			default:
				return `Error: unknown action "${action}"`;
		}
	},
};
