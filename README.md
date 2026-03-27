# learn-agents

Inspired by [Learn Claude Code](https://learn.shareai.run/en/s01/).

A CLI-based AI agent system built with Bun + TypeScript + Claude API.

Features a team architecture where a lead agent coordinates dynamically created workers, equipped with tools for shell execution, file operations, task management, background jobs, skills, and inter-agent messaging.

## Setup

```bash
bun install
cp .env.example .env
# Fill in ANTHROPIC_BASE_URL, ANTHROPIC_AUTH_TOKEN, ANTHROPIC_MODEL in .env
```

## Run

```bash
bun run dev
```

## Available Tools

| Tool | Description |
|------|-------------|
| `bash` | Shell execution (dangerous commands blocked) |
| `read_file` | Read files with optional offset/limit |
| `edit_file` | Edit files via exact string replacement |
| `todo_write` | In-memory todo list |
| `task` | Persistent tasks with dependency tracking |
| `spawn_agent` | Subagent with isolated context |
| `bg_run` | Background bash execution |
| `bg_list` | List background tasks |
| `use_skill` | Load a skill prompt |
| `create_member` | Add a worker agent to the team |
| `dispatch_agent` | Assign a task to a team member |
| `send_mail` / `check_mail` | Inter-agent messaging |
| `list_members` | List team members |

## Project Structure

See [AGENTS.md](./AGENTS.md) for full details.
