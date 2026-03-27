import type Anthropic from "@anthropic-ai/sdk";
import type { BackgroundTaskManager } from "./background.ts";
import { autoCompact, manualCompact, microCompact } from "./compact.ts";
import {
	createToolExecutor,
	type ToolDefinition,
	toAnthropicTools,
} from "./tool.ts";

export interface AgentOptions {
	client: Anthropic;
	model: string;
	systemPrompt: string;
	tools: ToolDefinition[];
	bgManager?: BackgroundTaskManager;
}

export class Agent {
	private client: Anthropic;
	private model: string;
	private systemPrompt: string;
	private tools: Anthropic.Tool[];
	private executeTool: ReturnType<typeof createToolExecutor>;
	private messages: Anthropic.MessageParam[] = [];
	private bgManager?: BackgroundTaskManager;

	constructor(options: AgentOptions) {
		this.client = options.client;
		this.model = options.model;
		this.systemPrompt = options.systemPrompt;
		this.tools = toAnthropicTools(options.tools);
		this.executeTool = createToolExecutor(options.tools);
		this.bgManager = options.bgManager;
	}

	async run(userMessage: string): Promise<string> {
		this.messages.push({ role: "user", content: userMessage });

		const parts: string[] = [];

		while (true) {
			microCompact(this.messages);

			const compacted = await autoCompact(
				this.client,
				this.model,
				this.messages,
			);
			if (compacted) {
				this.messages = compacted;
				console.log("\n> [auto_compact] Context compacted to disk");
			}

			// Drain completed background tasks into context
			if (this.bgManager) {
				const bgResults = this.bgManager.drain();
				if (bgResults.length > 0) {
					const bgMessage = bgResults.join("\n\n");
					console.log(
						`\n> [bg] ${bgResults.length} background task(s) completed`,
					);
					this.messages.push({
						role: "user",
						content: `[Background tasks completed]\n${bgMessage}`,
					});
				}
			}

			const response = await this.client.messages.create({
				model: this.model,
				max_tokens: 16000,
				system: this.systemPrompt,
				tools: this.tools,
				messages: this.messages,
			});

			this.messages.push({ role: "assistant", content: response.content });

			for (const block of response.content) {
				if (block.type === "text" && block.text) {
					parts.push(block.text);
				}
			}

			if (response.stop_reason === "end_turn") break;

			const toolUseBlocks = response.content.filter(
				(b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
			);

			if (toolUseBlocks.length === 0) break;

			const toolResults: Anthropic.ToolResultBlockParam[] = [];

			for (const toolUse of toolUseBlocks) {
				console.log(`\n> [${toolUse.name}]`, JSON.stringify(toolUse.input));

				const content = await this.executeTool(toolUse.name, toolUse.input);

				if (content.startsWith("Error:")) {
					console.log(`> ${content}`);
				}

				toolResults.push({
					type: "tool_result",
					tool_use_id: toolUse.id,
					content,
				});
			}

			this.messages.push({ role: "user", content: toolResults });
		}

		return parts.join("\n");
	}

	async compact(): Promise<void> {
		this.messages = await manualCompact(this.client, this.model, this.messages);
		console.log("\n> [manual_compact] Context compacted");
	}
}
