---
name: dev-harness-loop
description: >
  Workflow skill for orchestrating the three-agent dev harness (Planner → Generator → Evaluator loop).
  Use when building any non-trivial application from a short prompt. Covers the full loop: spec generation,
  sprint-by-sprint implementation, QA evaluation, iterative feedback, and graduation criteria.
---

# Dev Harness Loop Skill

## When to Use This Skill

Load this skill when you are **orchestrating** the three sub-agents (`planner`, `generator`, `evaluator`) to build a full application from a short prompt. This skill defines the scheduling logic, communication protocol, and loop termination rules.

---

## Agent Roles (Summary)

| Agent     | Input                                   | Output                              | Key Tool              |
| --------- | --------------------------------------- | ----------------------------------- | --------------------- |
| Planner   | 1–4 sentence user prompt                | `spec.md`                           | read, search          |
| Generator | `spec.md`, `qa-feedback.md` (if exists) | working code + `sprint-contract.md` | edit, run_in_terminal |
| Evaluator | running app + `sprint-contract.md`      | `qa-feedback.md`                    | Playwright MCP        |

---

## Loop Architecture

```
User Prompt
    │
    ▼
┌──────────┐
│  PLANNER  │  — runs once — expands prompt into spec.md
└──────────┘
    │  handoff: "Start Building"
    ▼
┌───────────┐
│ GENERATOR │  ◄──────────────────────────────────────┐
│ Sprint N  │  — reads spec.md, writes sprint-contract │
└───────────┘                                          │
    │  handoff: "Request QA Review"                    │
    ▼                                                  │
┌───────────┐                                          │
│ EVALUATOR │  — Playwright tests, scores 4 criteria   │
└───────────┘                                          │
    │                                                  │
    ├─ FAIL ──────────────────────────────────────────►┘
    │  handoff: "Iterate — Send Feedback to Generator"  (writes qa-feedback.md)
    │
    └─ PASS ──────────────────────────────────────────►  (if sprints remain)
       handoff: "Sprint Passed — Continue to Next Sprint"  → Generator, Sprint N+1

                                                           (if all sprints done)
                                                        ▼
                                                   Final Report
```

---

## Step-by-Step Orchestration

### Phase 1: Planning (runs once)

1. Invoke the **Planner** agent with the user's raw prompt.
2. Planner writes `spec.md` to the project root.
3. Planner hands off to Generator via "Start Building".

**Do not skip the Planner.** Without it, the Generator under-scopes the application and produces less feature-rich output.

---

### Phase 2: Sprint Loop (repeats for each sprint)

Each sprint follows a fixed four-step cycle:

#### Step A — Contract Negotiation

Generator writes `sprint-contract.md` defining:

- Features to implement this sprint
- Testable "Definition of Done" criteria (user-observable, Playwright-testable)
- Explicit out-of-scope items

The contract bridges the intentionally high-level spec and the concrete implementation. It prevents the Generator from building the wrong thing and gives the Evaluator unambiguous pass/fail criteria.

#### Step B — Implementation

Generator implements all contract features:

- Commits code after each sprint: `git commit -m "Sprint N: <name>"`
- Runs self-evaluation (starts dev server, traces through each criterion)
- Fixes obvious failures before handing off
- Appends self-assessment to `sprint-contract.md`

#### Step C — QA Evaluation

Evaluator receives the running application and `sprint-contract.md`:

- Uses Playwright MCP to click through the app (not just screenshots)
- Grades all four criteria (Design Quality, Originality, Craft, Functionality)
- Writes full findings to `qa-feedback.md`
- Decides: PASS or FAIL

#### Step D — Decision Gate

```
All 4 criteria ≥ threshold AND all contract criteria PASS?
    YES → handoff: "Sprint Passed — Continue to Next Sprint"
    NO  → handoff: "Iterate — Send Feedback to Generator"
```

Loop back to Step A (next sprint) or Step B (same sprint, fix round).

---

### Phase 3: Graduation

The harness finishes when:

- All sprints in `spec.md` have been completed and passed QA, **or**
- The maximum iteration budget is reached (see below).

Write a final `build-report.md` summarizing:

- Sprints completed and passed
- Outstanding known issues
- Total rounds per sprint
- Strategic notes for future iteration

---

## QA Score Thresholds

| Criterion      | Threshold | Notes                                                  |
| -------------- | --------- | ------------------------------------------------------ |
| Design Quality | 7/10      | Penalize generic AI patterns heavily                   |
| Originality    | 7/10      | At least one clearly custom creative decision required |
| Craft          | 6/10      | Zero broken fundamentals; console errors = fail        |
| Functionality  | 8/10      | All contract criteria must pass                        |

---

## Iteration Budget

| Limit                    | Default  | Notes                                     |
| ------------------------ | -------- | ----------------------------------------- |
| QA rounds per sprint     | 5        | After round 5, auto-pass with notes       |
| Total sprints            | Per spec | No hard cap; pace to model context window |
| Frontend-only iterations | 5–15     | Per harness.md frontend experiment        |

If a sprint is still failing after 5 QA rounds, use **PASS-WITH-NOTES**: mark it passed but document all unresolved issues in `qa-feedback.md` under a `## Known Remaining Issues` section. Move on to avoid infinite loops.

---

## Agent Communication Protocol (File Exchange)

Agents communicate exclusively via files in the project root. No agent should assume prior conversation context from another agent.

| File                 | Written by        | Read by              | Purpose                                |
| -------------------- | ----------------- | -------------------- | -------------------------------------- |
| `spec.md`            | Planner           | Generator, Evaluator | Full product specification             |
| `sprint-contract.md` | Generator         | Evaluator            | Current sprint definition of done      |
| `qa-feedback.md`     | Evaluator         | Generator            | Scores, failures, and fix instructions |
| `build-report.md`    | Evaluator (final) | —                    | End-of-run summary                     |

**Rule**: Every agent must read all relevant files at the start of its turn before doing any work. Never assume a file is unchanged since last read.

---

## Strategic Direction Signals

After each QA round, the Generator must make a strategic decision (logged in `sprint-contract.md`):

- **Refine**: scores are trending up, stay the course, polish existing direction
- **Pivot**: Design Quality or Originality are stuck below 7 after 2+ rounds; scrap the current aesthetic direction and try a fundamentally different approach

The Evaluator's critique should include explicit guidance on which path makes sense. Pivots are expected and desirable — the DAG-inspired architecture is designed to support them.

---

## Context Management

The harness uses automatic compaction (Claude Agent SDK default) rather than manual context resets. However:

- Each agent starts a fresh context window; file-based handoffs carry all necessary state.
- If `qa-feedback.md` grows very large (> 10 rounds of history), the Generator may summarize earlier rounds into a `qa-history.md` and keep only the latest round in `qa-feedback.md`.
- The Planner and Evaluator are stateless; they derive all context from files, never from conversation history.

---

## Cost and Time Expectations

Based on harness.md empirical results:

| Run Type                              | Duration  | Cost (approx) |
| ------------------------------------- | --------- | ------------- |
| Frontend design only (15 iterations)  | 2–4 hours | ~$20–50       |
| Full-stack app (sprint harness, Opus) | 4–6 hours | $124–200      |
| Full-stack app (simplified, Sonnet)   | 1–2 hours | $20–60        |

These are rough guides. Complex specs with many sprints will cost more.

---

## Example Invocation

To start the harness, invoke the Planner agent with a prompt like:

> "Build a 2D retro game maker with a level editor, sprite editor, entity behaviors, and a playable test mode."

The Planner expands this into a full spec, and the loop proceeds automatically via handoffs.

---

## Anti-Patterns to Avoid

- **Skipping the Planner**: Generator will under-scope and produce a less ambitious result.
- **Skipping the Evaluator**: Generator's self-assessment is unreliable; self-praised quality is often mediocre.
- **Over-specifying the Planner's output**: Keep the spec at product level. Granular technical details in the spec cause cascading errors downstream.
- **Infinite loops**: Always enforce the 5-round-per-sprint budget.
- **Lenient Evaluator**: Default posture is critical. Leniency in the Evaluator is a harness failure, not a feature.
