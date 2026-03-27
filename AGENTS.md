# AGENTS.md

## Project Overview

This is a Bun + TypeScript project for learning and building AI agents. The project implements a CLI-based agent loop that interacts with the Claude API, equipped with a set of tools.

## Tech Stack

- **Runtime**: Bun
- **Language**: TypeScript (strict mode)
- **LLM SDK**: @anthropic-ai/sdk
- **Linter & Formatter**: Biome

## Project Structure

```
src/
├── config.ts          # Reads env vars (ANTHROPIC_BASE_URL, ANTHROPIC_AUTH_TOKEN, ANTHROPIC_MODEL)
├── tool.ts            # ToolDefinition interface, toAnthropicTools(), createToolExecutor()
├── tools/
│   ├── bash.ts        # Shell execution with dangerous command filtering
│   ├── read-file.ts   # File reading with offset/limit
│   ├── edit-file.ts   # String-replacement based file editing
│   └── todo.ts        # In-memory todo list management
└── index.ts           # Agent loop + REPL entry point
```

## Commands

- `bun run dev` — Run the agent REPL
- `bun run check` — Run Biome linting and formatting checks
- `bun run format` — Auto-fix formatting and lint issues

## Adding a New Tool

1. Create a file in `src/tools/` exporting a `ToolDefinition<TInput>`
2. Register it in `src/index.ts` by adding to `allTools` array

Example:

```typescript
import type { ToolDefinition } from "../tool.ts";

export const myTool: ToolDefinition<{ param: string }> = {
  name: "my_tool",
  description: "What this tool does",
  inputSchema: {
    type: "object" as const,
    properties: {
      param: { type: "string", description: "..." },
    },
    required: ["param"],
  },
  async execute({ param }) {
    return "result";
  },
};
```

## Conventions

- Use `bun` as the package manager and runtime (not npm/yarn/node)
- Use TypeScript strict mode — no `any`
- Use Biome for all linting and formatting (not ESLint/Prettier)
- Indent with tabs, double quotes for strings (Biome defaults)
- Run `bun run check` before committing to ensure code quality
- Use method signature (`execute(input): ...`) in interfaces, not property signature (`execute: (input) => ...`), to leverage bivariant type checking
- Keep code simple and focused — avoid over-engineering
- Follow existing code patterns in the codebase
