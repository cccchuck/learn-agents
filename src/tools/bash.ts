import type { ToolDefinition } from "../tool.ts";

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

export const bashTool: ToolDefinition<{ command: string }> = {
	name: "bash",
	description:
		"Execute a bash command on the user's machine. Dangerous operations (rm -rf, sudo, etc.) are blocked.",
	inputSchema: {
		type: "object" as const,
		properties: {
			command: {
				type: "string",
				description: "The bash command to execute",
			},
		},
		required: ["command"],
	},
	async execute({ command }) {
		if (isDangerous(command)) {
			return `Error: blocked dangerous command — ${command}`;
		}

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
			return `Error: ${stderr || `exit code ${proc.exitCode}`}\n${stdout}`;
		}
		return stdout;
	},
};
