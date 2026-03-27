import Anthropic from "@anthropic-ai/sdk";
import { BackgroundTaskManager } from "./background.ts";
import { config } from "./config.ts";
import { loadSkills, skillListSummary } from "./skill.ts";
import { Team } from "./team.ts";
import { createToolExecutor } from "./tool.ts";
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

const leadTools = [...childTools, skillTool, ...bgTools];

const team = new Team(
	client,
	config.model,
	"lead",
	leadTools,
	childTools,
	skillSummary,
);

// --- REPL ---

const prompt = "You > ";
process.stdout.write(prompt);

for await (const line of console) {
	const input = line.trim();
	if (!input || input === "exit") break;

	const reply = await team.run(input);
	console.log(`\nAssistant > ${reply}\n`);
	process.stdout.write(prompt);
}
