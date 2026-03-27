# AGENTS.md

## Project Overview

This is a Bun + TypeScript project for learning and building AI agents.

## Tech Stack

- **Runtime**: Bun
- **Language**: TypeScript (strict mode)
- **Linter & Formatter**: Biome

## Commands

- `bun run dev` — Run the project in dev mode
- `bun run check` — Run Biome linting and formatting checks
- `bun run format` — Auto-fix formatting and lint issues

## Conventions

- Use `bun` as the package manager and runtime (not npm/yarn/node)
- Use TypeScript strict mode
- Use Biome for all linting and formatting (not ESLint/Prettier)
- Indent with tabs, double quotes for strings (Biome defaults)
- Run `bun run check` before committing to ensure code quality
- Keep code simple and focused — avoid over-engineering
- Follow existing code patterns in the codebase
