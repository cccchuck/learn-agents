import type Anthropic from "@anthropic-ai/sdk";
import { Agent } from "./agent.ts";
import { readMail, sendMail } from "./mailbox.ts";
import type { ToolDefinition } from "./tool.ts";

function createMailTools(agentName: string): ToolDefinition[] {
	const send: ToolDefinition<{ to: string; content: string }> = {
		name: "send_mail",
		description: "Send a message to another agent via their mailbox.",
		inputSchema: {
			type: "object" as const,
			properties: {
				to: { type: "string", description: "Recipient agent name" },
				content: { type: "string", description: "Message content" },
			},
			required: ["to", "content"],
		},
		async execute({ to, content }) {
			await sendMail({
				from: agentName,
				to,
				content,
				timestamp: new Date().toISOString(),
			});
			return `Mail sent to ${to}`;
		},
	};

	const check: ToolDefinition<Record<string, never>> = {
		name: "check_mail",
		description: "Check and read all messages in your mailbox.",
		inputSchema: {
			type: "object" as const,
			properties: {},
			required: [],
		},
		async execute() {
			const mails = await readMail(agentName);
			if (mails.length === 0) return "No new mail.";
			return mails
				.map((m) => `[${m.timestamp}] from ${m.from}: ${m.content}`)
				.join("\n");
		},
	};

	return [send, check];
}

export class Team {
	private members = new Map<string, Agent>();
	private client: Anthropic;
	private model: string;
	private childTools: ToolDefinition[];
	private lead: Agent;
	private leadName: string;

	constructor(
		client: Anthropic,
		model: string,
		leadName: string,
		leadBaseTools: ToolDefinition[],
		childTools: ToolDefinition[],
		skillSummary?: string,
	) {
		this.client = client;
		this.model = model;
		this.childTools = childTools;
		this.leadName = leadName;

		const leadMailTools = createMailTools(leadName);

		const skillSection = skillSummary
			? `\n\nYou have skills available. When a task matches a skill, use the use_skill tool to load it before proceeding.\n\n${skillSummary}`
			: "";

		this.lead = new Agent({
			client,
			model,
			systemPrompt: `You are the lead agent "${leadName}". You coordinate a team of agents to accomplish tasks.

You start with no team members. Use create_member to build your team as needed. Use dispatch_agent to assign tasks. Use check_mail to read responses. Synthesize results for the user.${skillSection}`,
			tools: [
				...leadBaseTools,
				...leadMailTools,
				this.createMemberTool(),
				this.createDispatchTool(),
				this.createListMembersTool(),
			],
		});
	}

	private createMemberTool(): ToolDefinition<{
		name: string;
		description: string;
	}> {
		return {
			name: "create_member",
			description:
				"Add a new agent to the team. The agent gets bash, file, and mail tools.",
			inputSchema: {
				type: "object" as const,
				properties: {
					name: {
						type: "string",
						description: "Unique name for the agent",
					},
					description: {
						type: "string",
						description: "What this agent specializes in (used as its role)",
					},
				},
				required: ["name", "description"],
			},
			execute: async ({ name, description }) => {
				if (this.members.has(name)) {
					return `Error: agent "${name}" already exists`;
				}

				const mailTools = createMailTools(name);
				const agent = new Agent({
					client: this.client,
					model: this.model,
					systemPrompt: `You are "${name}", a team member. Your role: ${description}

You can communicate with other agents via send_mail and check_mail. The lead agent is "${this.leadName}". Report results back to the lead when done.`,
					tools: [...this.childTools, ...mailTools],
				});

				this.members.set(name, agent);
				console.log(`\n> [team] Created member: ${name}`);
				return `Created team member "${name}" (${description})`;
			},
		};
	}

	private createDispatchTool(): ToolDefinition<{
		agentName: string;
		task: string;
	}> {
		return {
			name: "dispatch_agent",
			description:
				"Dispatch a task to a team member. The agent executes the task and the result is returned.",
			inputSchema: {
				type: "object" as const,
				properties: {
					agentName: {
						type: "string",
						description: "Name of the team member",
					},
					task: {
						type: "string",
						description: "The task to assign",
					},
				},
				required: ["agentName", "task"],
			},
			execute: async ({ agentName, task }) => {
				const agent = this.members.get(agentName);
				if (!agent) {
					const names = [...this.members.keys()].join(", ");
					return `Error: agent "${agentName}" not found. Members: ${names || "none"}`;
				}

				console.log(`\n> [dispatch] ${agentName}: ${task}`);
				const result = await agent.run(task);
				return `${agentName} completed:\n${result}`;
			},
		};
	}

	private createListMembersTool(): ToolDefinition<Record<string, never>> {
		return {
			name: "list_members",
			description: "List all current team members.",
			inputSchema: {
				type: "object" as const,
				properties: {},
				required: [],
			},
			execute: async () => {
				if (this.members.size === 0) return "No team members yet.";
				return [...this.members.keys()].map((n) => `- ${n}`).join("\n");
			},
		};
	}

	async run(userMessage: string): Promise<string> {
		return await this.lead.run(userMessage);
	}
}
