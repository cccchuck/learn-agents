import Anthropic from "@anthropic-ai/sdk";
import { Agent } from "./agent.ts";
import { config } from "./config.ts";
import { createAgentTool } from "./tools/agent.ts";
import { bashTool } from "./tools/bash.ts";
import { editFileTool } from "./tools/edit-file.ts";
import { readFileTool } from "./tools/read-file.ts";
import { todoWriteTool } from "./tools/todo.ts";

const client = new Anthropic({
	baseURL: config.baseURL,
	apiKey: config.authToken,
});

const childTools = [bashTool, readFileTool, editFileTool, todoWriteTool];
const agentTool = createAgentTool(client, config.model, childTools);
const allTools = [...childTools, agentTool];

const agent = new Agent({
	client,
	model: config.model,
	systemPrompt: `You are a helpful assistant with access to tools.
Use the tools to help users with tasks on their machine.
Always explain what you're about to do before using a tool.
Use spawn_agent when a task benefits from isolated focus or parallel exploration.`,
	tools: allTools,
});

// --- REPL ---

const prompt = "You > ";
process.stdout.write(prompt);

for await (const line of console) {
	const input = line.trim();
	if (!input || input === "exit") break;

	const reply = await agent.run(input);
	console.log(`\nAssistant > ${reply}\n`);
	process.stdout.write(prompt);
}
