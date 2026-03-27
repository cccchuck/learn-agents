import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type Anthropic from "@anthropic-ai/sdk";

const KEEP_RECENT = 6;
const AUTO_COMPACT_TOKEN_THRESHOLD = 100_000;
const COMPACT_DIR = join(process.cwd(), ".agents", "compact");

function estimateTokens(messages: Anthropic.MessageParam[]): number {
	return Math.ceil(JSON.stringify(messages).length / 4);
}

function findToolName(
	messages: Anthropic.MessageParam[],
	toolUseId: string,
): string {
	for (const msg of messages) {
		if (msg.role !== "assistant" || !Array.isArray(msg.content)) continue;
		for (const block of msg.content) {
			if (
				typeof block === "object" &&
				"type" in block &&
				block.type === "tool_use" &&
				"id" in block &&
				block.id === toolUseId
			) {
				return (block as Anthropic.ToolUseBlock).name;
			}
		}
	}
	return "unknown";
}

export function microCompact(messages: Anthropic.MessageParam[]): void {
	const boundary = messages.length - KEEP_RECENT;
	if (boundary <= 0) return;

	for (let i = 0; i < boundary; i++) {
		const msg = messages[i];
		if (!msg || msg.role !== "user" || !Array.isArray(msg.content)) continue;

		messages[i] = {
			role: "user",
			content: msg.content.map((block) => {
				if (
					typeof block === "object" &&
					"type" in block &&
					block.type === "tool_result"
				) {
					const toolResult = block as Anthropic.ToolResultBlockParam;
					const toolName = findToolName(messages, toolResult.tool_use_id);
					return {
						...toolResult,
						content: `[Previous: used ${toolName}]`,
					};
				}
				return block;
			}),
		};
	}
}

export async function autoCompact(
	client: Anthropic,
	model: string,
	messages: Anthropic.MessageParam[],
): Promise<Anthropic.MessageParam[] | null> {
	if (estimateTokens(messages) < AUTO_COMPACT_TOKEN_THRESHOLD) return null;

	await mkdir(COMPACT_DIR, { recursive: true });
	const filename = `${Date.now()}.json`;
	const filePath = join(COMPACT_DIR, filename);
	await writeFile(filePath, JSON.stringify(messages, null, 2), "utf-8");

	const summary = await summarize(client, model, messages);

	return [
		{
			role: "user",
			content: `[Context compacted. Full history saved to: ${filePath}]\n\nSummary of previous conversation:\n${summary}`,
		},
		{
			role: "assistant",
			content:
				"Understood. I have the summary of our previous conversation and will continue from here.",
		},
	];
}

export async function manualCompact(
	client: Anthropic,
	model: string,
	messages: Anthropic.MessageParam[],
): Promise<Anthropic.MessageParam[]> {
	const summary = await summarize(client, model, messages);

	return [
		{
			role: "user",
			content: `[Context manually compacted]\n\nSummary of previous conversation:\n${summary}`,
		},
		{
			role: "assistant",
			content:
				"Understood. I have the summary of our previous conversation and will continue from here.",
		},
	];
}

async function summarize(
	client: Anthropic,
	model: string,
	messages: Anthropic.MessageParam[],
): Promise<string> {
	const response = await client.messages.create({
		model,
		max_tokens: 4000,
		system:
			"Summarize the following conversation concisely. Focus on: decisions made, tasks completed, current state, and any pending work. Be thorough but brief.",
		messages: [
			{
				role: "user",
				content: `Summarize this conversation:\n\n${JSON.stringify(messages)}`,
			},
		],
	});

	const text = response.content.find(
		(b): b is Anthropic.TextBlock => b.type === "text",
	);
	return text?.text ?? "Failed to generate summary.";
}
