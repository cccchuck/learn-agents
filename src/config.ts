export const config = {
	baseURL: Bun.env.ANTHROPIC_BASE_URL,
	authToken: Bun.env.ANTHROPIC_AUTH_TOKEN,
	model: Bun.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6",
};
