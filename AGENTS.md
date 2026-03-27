# AGENTS.md

## Project Overview

A Bun + TypeScript project for learning and building AI agents. Features a team-based architecture where a lead agent coordinates dynamically created worker agents, with tool use, background tasks, context compaction, skills, and persistent task management.

## Tech Stack

- **Runtime**: Bun
- **Language**: TypeScript (strict mode)
- **LLM SDK**: @anthropic-ai/sdk
- **Linter & Formatter**: Biome

## Project Structure

```
src/
├── config.ts              # Env vars: ANTHROPIC_BASE_URL, ANTHROPIC_AUTH_TOKEN, ANTHROPIC_MODEL
├── tool.ts                # ToolDefinition interface, toAnthropicTools(), createToolExecutor()
├── agent.ts               # Agent class — reusable agent loop with compact + background drain
├── team.ts                # Team class — lead agent + dynamic member creation + mailbox
├── mailbox.ts             # JSONL-based inter-agent messaging (.agents/mailbox/)
├── background.ts          # BackgroundTaskManager — async task queue with drain
├── compact.ts             # Context compaction: micro, auto (disk), manual
├── skill.ts               # Skill loader from project/global directories
├── tools/
│   ├── bash.ts            # Shell execution with dangerous command filtering
│   ├── read-file.ts       # File reading with offset/limit
│   ├── edit-file.ts       # String-replacement based file editing
│   ├── todo.ts            # In-memory todo list
│   ├── task.ts            # Persistent tasks with dependency tracking (.tasks/)
│   ├── agent.ts           # spawn_agent — subagent with isolated context
│   ├── skill.ts           # use_skill — load skill prompt by name
│   └── background.ts      # bg_run (background bash), bg_list
└── index.ts               # Entry point — wires up Team + REPL
```

## Architecture

### Agent Teams

The main entry point creates a **Team** with a lead agent. The lead can:

- `create_member` — dynamically add worker agents with a name and role
- `dispatch_agent` — assign tasks to workers
- `send_mail` / `check_mail` — communicate via JSONL mailbox files
- `list_members` — see current team

Worker agents get all child tools + mail tools automatically.

### Context Compaction

- **micro_compact** — old tool_results (beyond 6 recent turns) replaced with `[Previous: used toolName]`
- **auto_compact** — when tokens > 100K, saves full context to `.agents/compact/`, LLM summarizes
- **manual_compact** — `/compact` command in REPL (currently disabled since lead is Team)

### Background Tasks

`bg_run` dispatches bash commands asynchronously. Completed results are drained into agent context before each API call.

### Skills

Loaded from `~/.agent/skills/`, `~/.claude/skills/`, and `.agents/skills/` (project overrides global). Each skill is a `<dir>/SKILL.md` with YAML frontmatter (name + description). Summaries injected into lead's system prompt; full content loaded via `use_skill` tool.

## Commands

- `bun run dev` — Run the agent REPL
- `bun run check` — Run Biome linting and formatting checks
- `bun run format` — Auto-fix formatting and lint issues

## Adding a New Tool

1. Create a file in `src/tools/` exporting a `ToolDefinition<TInput>`
2. Register it in `src/index.ts` by adding to `childTools` or `leadTools`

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
