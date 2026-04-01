---
name: harness-orchestrator
description: "Orchestrate a multi-agent build harness with planner, generator, and evaluator agents. Use when: building a complete application from a short prompt, running the full harness pipeline, multi-agent coding workflow, autonomous app development."
argument-hint: "Describe the app you want to build in 1-4 sentences"
---

# Harness Orchestrator

A three-agent orchestration skill inspired by the GAN-style multi-agent architecture described in Anthropic's harness research. It coordinates a **Planner**, **Generator**, and **Evaluator** to build complete applications from short prompts.

## When to Use

- You have a short product idea (1–4 sentences) and want a fully built application
- You want autonomous multi-agent coding with QA feedback loops
- You need the quality lift that comes from separating building from evaluation

## Architecture

```
User Prompt (1-4 sentences)
        │
        ▼
┌──────────────┐
│   Planner    │  → Expands prompt into full product spec (spec.md)
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  Generator   │  → Builds features from spec, writes sprint-report.md
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  Evaluator   │  → Tests the app, grades it, writes qa-report.md
└──────┬───────┘
       │
       ├─ PASS → Next feature (back to Generator)
       │
       └─ FAIL → Feedback to Generator → Re-build → Re-evaluate
```

## Procedure

### Phase 1: Planning

1. Take the user's short prompt
2. Invoke the **planner** subagent with the user's prompt
3. The planner writes `spec.md` — a full product spec with features, design language, sprint plan, and AI integration opportunities
4. Review the spec briefly: does it cover the user's intent? Is it ambitious enough?

### Phase 2: Build & Evaluate Loop

For each sprint/feature group in the spec:

5. Invoke the **generator** subagent with instructions to:
   - Read `spec.md`
   - Implement the next feature(s) in the sprint plan
   - Write `sprint-report.md` when done
6. Invoke the **evaluator** subagent with instructions to:
   - Read `spec.md` and `sprint-report.md`
   - Start the app and test thoroughly
   - Write `qa-report.md` with scores and verdict
7. Check the evaluator's verdict:
   - **PASS** (all criteria ≥ 6): Move to the next sprint → go to step 5
   - **FAIL**: Feed the `qa-report.md` back to the generator → go to step 5 with fix instructions
8. Limit fix iterations to **3 rounds per sprint** to avoid infinite loops

### Phase 3: Final Review

9. After all sprints complete, invoke the evaluator for a **final full-app review**
10. Address any remaining critical issues
11. Summarize what was built, known limitations, and how to run the app

## Key Principles

- **Planner stays high-level**: Product context and design direction, not implementation details. If the planner over-specifies technical details and gets something wrong, errors cascade downstream.
- **Generator builds fully**: No stubs, no half-implementations. Each feature should be complete and testable.
- **Evaluator stays skeptical**: The evaluator's job is to find problems. Tuned to be critical, not lenient. Any criterion below 6/10 fails the sprint.
- **File-based communication**: Agents communicate via `spec.md`, `sprint-report.md`, and `qa-report.md`. Each agent reads what the previous one wrote.

## Artifacts

| File               | Written by | Read by                           |
| ------------------ | ---------- | --------------------------------- |
| `spec.md`          | Planner    | Generator, Evaluator              |
| `sprint-report.md` | Generator  | Evaluator                         |
| `qa-report.md`     | Evaluator  | Generator (on fail), Orchestrator |

## Example Prompts

- "Build a fully featured DAW in the browser using the Web Audio API"
- "Create a 2D retro game maker with a level editor, sprite editor, entity behaviors, and playable test mode"
- "Build a collaborative whiteboard app with real-time sync, drawing tools, and AI-assisted diagram generation"
