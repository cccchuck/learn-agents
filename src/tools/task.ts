import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ToolDefinition } from "../tool.ts";

const TASKS_DIR = join(process.cwd(), ".tasks");

interface Task {
	id: number;
	content: string;
	status: "pending" | "in_progress" | "completed";
	dependencies: number[];
	dependents: number[];
}

async function ensureDir(): Promise<void> {
	await mkdir(TASKS_DIR, { recursive: true });
}

function taskPath(id: number): string {
	return join(TASKS_DIR, `task_${id}.json`);
}

async function readTask(id: number): Promise<Task | null> {
	try {
		const content = await readFile(taskPath(id), "utf-8");
		return JSON.parse(content) as Task;
	} catch {
		return null;
	}
}

async function writeTask(task: Task): Promise<void> {
	await ensureDir();
	await writeFile(taskPath(task.id), JSON.stringify(task, null, 2), "utf-8");
}

async function deleteTask(id: number): Promise<boolean> {
	try {
		await unlink(taskPath(id));
		return true;
	} catch {
		return false;
	}
}

async function allTasks(): Promise<Task[]> {
	await ensureDir();
	const entries = await readdir(TASKS_DIR);
	const tasks: Task[] = [];
	for (const entry of entries) {
		const match = entry.match(/^task_(\d+)\.json$/);
		if (!match) continue;
		const task = await readTask(Number(match[1]));
		if (task) tasks.push(task);
	}
	return tasks.sort((a, b) => a.id - b.id);
}

async function nextId(): Promise<number> {
	const tasks = await allTasks();
	if (tasks.length === 0) return 1;
	return Math.max(...tasks.map((t) => t.id)) + 1;
}

export const taskTool: ToolDefinition<{
	action: "create" | "update" | "remove" | "list" | "get";
	id?: number;
	content?: string;
	status?: Task["status"];
	dependencies?: number[];
}> = {
	name: "task",
	description:
		"Manage persistent tasks with dependency tracking. Actions: create (content, optional dependencies), update (id, optional content/status — status cannot be in_progress if dependencies are not completed), remove (id), get (id), list.",
	inputSchema: {
		type: "object" as const,
		properties: {
			action: {
				type: "string",
				enum: ["create", "update", "remove", "list", "get"],
				description: "The action to perform",
			},
			id: {
				type: "number",
				description: "Task ID (for update/remove/get)",
			},
			content: {
				type: "string",
				description: "Task description (for create/update)",
			},
			status: {
				type: "string",
				enum: ["pending", "in_progress", "completed"],
				description: "Task status (for update)",
			},
			dependencies: {
				type: "array",
				items: { type: "number" },
				description: "IDs of tasks this task depends on (for create)",
			},
		},
		required: ["action"],
	},
	async execute({ action, id, content, status, dependencies }) {
		switch (action) {
			case "create": {
				if (!content) return "Error: content is required for create";
				const deps = dependencies ?? [];
				// Validate dependencies exist
				for (const depId of deps) {
					const dep = await readTask(depId);
					if (!dep) return `Error: dependency task #${depId} not found`;
				}
				const task: Task = {
					id: await nextId(),
					content,
					status: "pending",
					dependencies: deps,
					dependents: [],
				};
				await writeTask(task);
				// Register as dependent on each dependency
				for (const depId of deps) {
					const dep = await readTask(depId);
					if (dep) {
						dep.dependents.push(task.id);
						await writeTask(dep);
					}
				}
				return `Created task #${task.id}: ${task.content}${deps.length ? ` (depends on: ${deps.map((d) => `#${d}`).join(", ")})` : ""}`;
			}
			case "update": {
				if (!id) return "Error: id is required for update";
				const task = await readTask(id);
				if (!task) return `Error: task #${id} not found`;
				if (content) task.content = content;
				if (status) {
					if (status === "in_progress" && task.dependencies.length > 0) {
						for (const depId of task.dependencies) {
							const dep = await readTask(depId);
							if (dep && dep.status !== "completed") {
								return `Error: cannot start task #${id} — dependency #${depId} is not completed`;
							}
						}
					}
					task.status = status;
				}
				await writeTask(task);
				return `Updated task #${id}: [${task.status}] ${task.content}`;
			}
			case "remove": {
				if (!id) return "Error: id is required for remove";
				const task = await readTask(id);
				if (!task) return `Error: task #${id} not found`;
				// Remove from dependents of dependencies
				for (const depId of task.dependencies) {
					const dep = await readTask(depId);
					if (dep) {
						dep.dependents = dep.dependents.filter((d) => d !== id);
						await writeTask(dep);
					}
				}
				// Remove from dependencies of dependents
				for (const depId of task.dependents) {
					const dep = await readTask(depId);
					if (dep) {
						dep.dependencies = dep.dependencies.filter((d) => d !== id);
						await writeTask(dep);
					}
				}
				await deleteTask(id);
				return `Removed task #${id}`;
			}
			case "get": {
				if (!id) return "Error: id is required for get";
				const task = await readTask(id);
				if (!task) return `Error: task #${id} not found`;
				const lines = [
					`#${task.id} [${task.status}] ${task.content}`,
					`  dependencies: ${task.dependencies.length ? task.dependencies.map((d) => `#${d}`).join(", ") : "none"}`,
					`  dependents: ${task.dependents.length ? task.dependents.map((d) => `#${d}`).join(", ") : "none"}`,
				];
				return lines.join("\n");
			}
			case "list": {
				const tasks = await allTasks();
				if (tasks.length === 0) return "No tasks.";
				return tasks
					.map((t) => {
						const deps = t.dependencies.length
							? ` (deps: ${t.dependencies.map((d) => `#${d}`).join(", ")})`
							: "";
						return `#${t.id} [${t.status}] ${t.content}${deps}`;
					})
					.join("\n");
			}
			default:
				return `Error: unknown action "${action}"`;
		}
	},
};
