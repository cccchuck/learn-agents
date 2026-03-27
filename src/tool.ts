import type Anthropic from "@anthropic-ai/sdk";

export interface ToolDefinition<TInput = Record<string, unknown>> {
	name: string;
	description: string;
	inputSchema: Anthropic.Tool["input_schema"];
	execute(input: TInput): Promise<string>;
}

export function toAnthropicTools(tools: ToolDefinition[]): Anthropic.Tool[] {
	return tools.map((t) => ({
		name: t.name,
		description: t.description,
		input_schema: t.inputSchema,
	}));
}

export function createToolExecutor(tools: ToolDefinition[]) {
	const map = new Map(tools.map((t) => [t.name, t]));

	return async (name: string, input: unknown): Promise<string> => {
		const tool = map.get(name);
		if (!tool) return `Error: unknown tool "${name}"`;

		try {
			return await tool.execute(input as Record<string, unknown>);
		} catch (e) {
			return `Error: ${e}`;
		}
	};
}
