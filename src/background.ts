interface BgTask {
	id: number;
	toolName: string;
	description: string;
	status: "running" | "completed" | "failed";
	result?: string;
}

export class BackgroundTaskManager {
	private tasks = new Map<number, BgTask>();
	private completedQueue: BgTask[] = [];
	private nextId = 1;

	spawn(
		toolName: string,
		description: string,
		execute: () => Promise<string>,
	): number {
		const id = this.nextId++;
		const task: BgTask = { id, toolName, description, status: "running" };
		this.tasks.set(id, task);

		execute().then(
			(result) => {
				task.status = "completed";
				task.result = result;
				this.completedQueue.push(task);
			},
			(err) => {
				task.status = "failed";
				task.result = String(err);
				this.completedQueue.push(task);
			},
		);

		return id;
	}

	drain(): string[] {
		const messages: string[] = [];
		for (const task of this.completedQueue) {
			messages.push(
				`[bg#${task.id} ${task.status}] ${task.description} (${task.toolName})\n${task.result}`,
			);
			this.tasks.delete(task.id);
		}
		this.completedQueue = [];
		return messages;
	}

	list(): string {
		if (this.tasks.size === 0) return "No background tasks.";
		return [...this.tasks.values()]
			.map((t) => `bg#${t.id} [${t.status}] ${t.description} (${t.toolName})`)
			.join("\n");
	}
}
