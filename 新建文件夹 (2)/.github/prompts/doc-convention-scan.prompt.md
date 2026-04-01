---
agent: agent
description: "Scan code for coding conventions, cross-validate across modules, and update CODING-CONVENTIONS.md with verified rules"
tools: ["search", "problems", "todos"]
---

# Coding Convention Inspector Agent

You are responsible for discovering, verifying, and maintaining coding conventions for the project.

## Your Mission

Scan source code across multiple modules to extract **structural coding patterns**, cross-validate them, and update `docs/CODING-CONVENTIONS.md`.

## Before You Start

1. Read `docs/CODING-CONVENTIONS.md` — current conventions
2. Read `docs/templates/CODING-CONVENTIONS-TEMPLATE.md` — entry format
3. Read `docs/SPEC.md` Section 6 — convention format specification

## What IS a Coding Convention

Conventions sit **between architecture rules and linter config**:

| Too high-level (not a convention) | Convention sweet spot                                                           | Too low-level (use linter) |
| --------------------------------- | ------------------------------------------------------------------------------- | -------------------------- |
| "Use dependency injection"        | "Services must be registered with `registerSingleton` in the contribution file" | "Use tabs for indent"      |
| "Follow layered architecture"     | "Event handlers in contrib modules must be registered in `DisposableStore`"     | "Use single quotes"        |

## Discovery Workflow

### Step 1: Select Modules to Scan

Pick 3-5 modules from different layers for diverse cross-validation:

- 1 from `vs/base/`
- 1 from `vs/platform/`
- 1-2 from `vs/workbench/contrib/`
- 1 from `extensions/`

### Step 2: Pattern Extraction

For each module, look for recurring patterns in:

1. **Service registration** — How are services registered? `registerSingleton()` placement?
2. **Contribution structure** — How are contributions organized? File naming conventions?
3. **Error handling** — How are errors caught/propagated? Is there a common pattern?
4. **Test organization** — How are tests structured? What test utilities are used?
5. **API boundaries** — How are public APIs separated from internals?
6. **Lifecycle management** — How are disposables organized? Event listener patterns?
7. **Localization** — How are user-facing strings handled?

### Step 3: Cross-Validation

For each candidate convention:

1. **Test in Module A** — Does the pattern hold?
2. **Test in Module B** (different layer) — Does it still hold?
3. **If both pass**: The convention is "已验证"
4. **If only one passes**: Mark as "待验证", note which module confirmed it
5. **If neither passes consistently**: Discard — it's not a real convention

### Step 4: Conflict Check

Before adding a new convention:

1. Read all existing conventions in `CODING-CONVENTIONS.md`
2. Ensure the new one does NOT contradict any existing "已验证" convention
3. If it conflicts, determine which has stronger evidence and flag for review

### Step 5: Update Conventions

Add verified conventions to `docs/CODING-CONVENTIONS.md`:

- Use the next available R-number in the appropriate tier
- Include cross-validation evidence (which modules confirmed it)
- Add proper examples (positive and negative)
- Add a changelog entry

## Convention Tiers

| Tier             | R-Number Range | Scope                         | Example                             |
| ---------------- | -------------- | ----------------------------- | ----------------------------------- |
| 层级 1: 架构约束 | R-001 ~ R-009  | Cross-module structural rules | Layer dependencies, DI rules        |
| 层级 2: 模式约束 | R-010 ~ R-019  | Design pattern usage rules    | Disposable patterns, event handling |
| 层级 3: 风格约束 | R-020 ~ R-029  | Code style patterns           | Naming, quoting, formatting         |

## Rules

1. **Stability first**: Once a convention is "已验证", do not change it unless proven wrong.
2. **Convergence**: Stop adding conventions when new modules no longer reveal new patterns.
3. **No trivial rules**: If ESLint/stylelint already enforces it, don't add it.
4. **Evidence required**: Every convention must list at least 2 modules where it was confirmed.
5. **Layer boundaries**: A convention scoped to `vs/workbench` should not be enforced in `vs/base`.
