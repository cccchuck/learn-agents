import Anthropic from "@anthropic-ai/sdk";
import { Agent } from "./agent.ts";
import { BackgroundTaskManager } from "./background.ts";
import { config } from "./config.ts";
import { loadSkills, skillListSummary } from "./skill.ts";
import { createToolExecutor } from "./tool.ts";
import { createAgentTool } from "./tools/agent.ts";
import { createBgTools } from "./tools/background.ts";
import { bashTool } from "./tools/bash.ts";
import { editFileTool } from "./tools/edit-file.ts";
import { readFileTool } from "./tools/read-file.ts";
import { createSkillTool } from "./tools/skill.ts";
import { taskTool } from "./tools/task.ts";
import { todoWriteTool } from "./tools/todo.ts";

const client = new Anthropic({
	baseURL: config.baseURL,
	apiKey: config.authToken,
});

const skills = await loadSkills();
const skillTool = createSkillTool(skills);
const skillSummary = skillListSummary(skills);

const childTools = [
	bashTool,
	readFileTool,
	editFileTool,
	todoWriteTool,
	taskTool,
];
const childExecutor = createToolExecutor(childTools);
const bgManager = new BackgroundTaskManager();
const bgTools = createBgTools(bgManager, childExecutor);
const agentTool = createAgentTool(client, config.model, childTools);
const allTools = [...childTools, agentTool, skillTool, ...bgTools];

const systemPrompt = [
	`You are a helpful assistant with access to tools.
Use the tools to help users with tasks on their machine.
Always explain what you're about to do before using a tool.
Use spawn_agent when a task benefits from isolated focus or parallel exploration.`,
	skillSummary
		? `\nYou have skills available. When a task matches a skill, use the use_skill tool to load it before proceeding.\n\n${skillSummary}`
		: "",
]
	.filter(Boolean)
	.join("\n");

const agent = new Agent({
	client,
	model: config.model,
	systemPrompt,
	tools: allTools,
	bgManager,
});

// --- REPL ---

const prompt = "You > ";
process.stdout.write(prompt);

for await (const line of console) {
	const input = line.trim();
	if (!input || input === "exit") break;

	if (input === "/compact") {
		await agent.compact();
		process.stdout.write(prompt);
		continue;
	}

	const reply = await agent.run(input);
	console.log(`\nAssistant > ${reply}\n`);
	process.stdout.write(prompt);
}
