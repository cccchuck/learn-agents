import Anthropic from "@anthropic-ai/sdk";
import { config } from "./config.ts";
import { createToolExecutor, toAnthropicTools } from "./tool.ts";
import { bashTool } from "./tools/bash.ts";
import { editFileTool } from "./tools/edit-file.ts";
import { readFileTool } from "./tools/read-file.ts";
import { todoWriteTool } from "./tools/todo.ts";

const client = new Anthropic({
	baseURL: config.baseURL,
	apiKey: config.authToken,
});

const allTools = [bashTool, readFileTool, editFileTool, todoWriteTool];
const tools = toAnthropicTools(allTools);
const executeTool = createToolExecutor(allTools);

// --- Agent Loop ---

const messages: Anthropic.MessageParam[] = [];

const SYSTEM_PROMPT = `You are a helpful assistant with access to tools.
Use the tools to help users with tasks on their machine.
Always explain what you're about to do before using a tool.`;

async function agentLoop(userMessage: string): Promise<string> {
	messages.push({ role: "user", content: userMessage });

	const parts: string[] = [];

	while (true) {
		const response = await client.messages.create({
			model: config.model,
			max_tokens: 16000,
			system: SYSTEM_PROMPT,
			tools,
			messages,
		});

		messages.push({ role: "assistant", content: response.content });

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

			const content = await executeTool(toolUse.name, toolUse.input);

			if (content.startsWith("Error:")) {
				console.log(`> ${content}`);
			}

			toolResults.push({
				type: "tool_result",
				tool_use_id: toolUse.id,
				content,
			});
		}

		messages.push({ role: "user", content: toolResults });
	}

	return parts.join("\n");
}

// --- REPL ---

const prompt = "You > ";
process.stdout.write(prompt);

for await (const line of console) {
	const input = line.trim();
	if (!input || input === "exit") break;

	const reply = await agentLoop(input);
	console.log(`\nAssistant > ${reply}\n`);
	process.stdout.write(prompt);
}
