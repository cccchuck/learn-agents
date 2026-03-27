import Anthropic from "@anthropic-ai/sdk";
import { config } from "./config.ts";

const client = new Anthropic({
	baseURL: config.baseURL,
	apiKey: config.authToken,
});

// --- Bash Tool ---

const DANGEROUS_PATTERNS = [
	/\brm\s+(-\w+\s+)*-r/, // rm -r, rm -rf, rm -fr
	/\brm\s+(-\w+\s+)*\//, // rm /...
	/\bmkfs\b/,
	/\bdd\s+/,
	/\b:(){ :|:& };:/, // fork bomb
	/\bchmod\s+(-\w+\s+)*777\b/,
	/\bchown\s+(-\w+\s+)*root\b/,
	/>\s*\/dev\/sd/,
	/\bshutdown\b/,
	/\breboot\b/,
	/\bcurl\b.*\|\s*(ba)?sh/, // curl | sh
	/\bwget\b.*\|\s*(ba)?sh/,
	/\bsudo\b/,
	/\bsu\s+/,
];

function isDangerous(command: string): boolean {
	return DANGEROUS_PATTERNS.some((p) => p.test(command));
}

async function executeBash(
	command: string,
): Promise<{ output: string; error?: string }> {
	if (isDangerous(command)) {
		return {
			output: "",
			error: `Blocked: dangerous command detected — ${command}`,
		};
	}

	try {
		const proc = Bun.spawn(["bash", "-c", command], {
			stdout: "pipe",
			stderr: "pipe",
			env: { ...Bun.env, PATH: Bun.env.PATH },
		});

		const [stdout, stderr] = await Promise.all([
			new Response(proc.stdout).text(),
			new Response(proc.stderr).text(),
		]);
		await proc.exited;

		if (proc.exitCode !== 0) {
			return { output: stdout, error: stderr || `exit code ${proc.exitCode}` };
		}
		return { output: stdout };
	} catch (e) {
		return { output: "", error: String(e) };
	}
}

const tools: Anthropic.Tool[] = [
	{
		name: "bash",
		description:
			"Execute a bash command on the user's machine. Use this to run shell commands, read files, list directories, etc. Dangerous operations (rm -rf, sudo, etc.) are blocked.",
		input_schema: {
			type: "object" as const,
			properties: {
				command: {
					type: "string",
					description: "The bash command to execute",
				},
			},
			required: ["command"],
		},
	},
];

// --- Agent Loop ---

const messages: Anthropic.MessageParam[] = [];

const SYSTEM_PROMPT = `You are a helpful assistant with access to a bash tool.
Use the bash tool to help users with tasks on their machine.
Always explain what you're about to do before running a command.`;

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

		// Collect text blocks
		for (const block of response.content) {
			if (block.type === "text" && block.text) {
				parts.push(block.text);
			}
		}

		if (response.stop_reason === "end_turn") break;

		// Handle tool calls
		const toolUseBlocks = response.content.filter(
			(b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
		);

		if (toolUseBlocks.length === 0) break;

		const toolResults: Anthropic.ToolResultBlockParam[] = [];

		for (const toolUse of toolUseBlocks) {
			const { command } = toolUse.input as { command: string };
			console.log(`\n> Running: ${command}`);

			const result = await executeBash(command);
			const content = result.error
				? `Error: ${result.error}\n${result.output}`
				: result.output;

			if (result.error) {
				console.log(`> Error: ${result.error}`);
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
