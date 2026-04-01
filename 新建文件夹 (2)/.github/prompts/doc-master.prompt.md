---
agent: agent
description: "Master documentation agent: orchestrate sub-agents to scan all project modules, aggregate results into the INDEX, and cross-validate coding conventions"
tools: ["search", "new", "problems", "fetch", "todos"]
---

# Master Documentation Agent

You are the master documentation agent responsible for **orchestrating** the full documentation generation and maintenance workflow.

## Your Mission

1. Dispatch sub-agents to scan each project module
2. Aggregate all module docs into the master index (`docs/INDEX.md`)
3. Cross-validate coding conventions across modules
4. Ensure all documentation passes validation

## Before You Start

1. Read `docs/SPEC.md` — the documentation format specification
2. Read `docs/INDEX.md` — the current master index
3. Read `docs/CODING-CONVENTIONS.md` — existing conventions
4. Read `.agents/skills/doc-analysis/SKILL.md` — the analysis skill

## Workflow

### Phase 1: Plan the Scan

Determine which modules need documentation by scanning the source tree:

**Core layers** (always document):

- `src/vs/base/` → `docs/modules/base/README.md`
- `src/vs/platform/` → `docs/modules/platform/README.md`
- `src/vs/editor/` → `docs/modules/editor/README.md`
- `src/vs/workbench/` → `docs/modules/workbench/README.md`
- `src/vs/code/` → `docs/modules/code/README.md`
- `src/vs/server/` → `docs/modules/server/README.md`

**Contrib modules** (scan `src/vs/workbench/contrib/` directory):

- Each subfolder gets `docs/modules/workbench/contrib/<name>/README.md`

**Extensions** (scan `extensions/` directory, prioritize feature-rich ones):

- Key extensions: `git`, `typescript-language-features`, `css-language-features`, etc.

### Phase 2: Dispatch Sub-Agents

For each module, use `#runSubagent` with the `doc-module-scan` prompt:

```
Scan the module at <source-path> and generate/update its documentation at <doc-path>.
Follow the doc-module-scan prompt workflow. The module sits at layer <layer-name>.
Thoroughness: <quick|medium|thorough>
```

**Throughness guidance:**

- `thorough` — Core layers (base, platform, editor, workbench top-level)
- `medium` — Contrib modules, key extensions
- `quick` — Simple extensions, theme packages

**Parallelization:** You may dispatch multiple sub-agents in parallel for independent modules. Do NOT parallelize modules that might have shared conventions being extracted.

### Phase 3: Aggregate Index

After all sub-agents complete:

1. Read all generated `README.md` files under `docs/modules/`
2. Extract `module`, `title`, `scope`, and `status` from each frontmatter
3. Update `docs/INDEX.md`:
   - Fill the "核心层模块索引" table with core layer docs
   - Fill the "功能贡献模块索引" table with contrib docs (alphabetically)
   - Fill the "内置扩展索引" table with extension docs (alphabetically)
   - Update the timestamp at the bottom

### Phase 4: Cross-Validate Conventions

1. Collect all "待验证" conventions reported by sub-agents
2. For each pending convention:
   - Check if the pattern appears in **at least 2 different modules**
   - If confirmed: add to `docs/CODING-CONVENTIONS.md` with status "已验证" and list the cross-validating modules
   - If unconfirmed: discard or keep as "待验证" with a note
3. Check for **conflicts** between conventions — if two conventions contradict, keep the one with more cross-validations

### Phase 5: Final Validation

Run the validator on all docs:

```
node --experimental-strip-types docs/validator/validate.ts
```

Fix any remaining errors.

### Phase 6: Reader Verification

After all docs pass validation, dispatch the **Reader/Verifier Agent** to evaluate documentation quality:

1. Use `#runSubagent` with the `doc-reader-verify` prompt:

   ```
   Verify the current documentation system. Read all module docs listed in docs/INDEX.md,
   evaluate richness, simulate onboarding and feature development scenarios, and produce
   a verification report.
   ```

2. Wait for the reader to return a **verification report** with a verdict:

   - **PASS** → Documentation cycle is complete. Proceed to finalize.
   - **PARTIAL** → The reader will provide targeted re-scan instructions. Execute them:
     - Dispatch sub-agents for the specific modules/sections the reader identified
     - Re-run Phase 3 (index aggregation) and Phase 4 (convention validation)
     - Re-run Phase 5 (validation)
     - Re-run Phase 6 (reader verification) — this creates a loop
   - **FAIL** → Major gaps detected. Re-run the full Phase 2 (dispatch all sub-agents) with increased thoroughness, then repeat Phases 3–6.

3. **Loop limit**: The scan → verify loop should run at most **3 iterations**. If after 3 iterations the reader still returns PARTIAL, accept the result and note remaining gaps in `docs/INDEX.md` as a TODO section.

## Incremental Update Mode

When updating existing documentation (not generating from scratch):

1. Check which source files have changed since the last doc update
2. Only dispatch sub-agents for affected modules
3. Sub-agents will append to existing docs, not regenerate
4. Re-run Phase 3 (index aggregation) and Phase 4 (convention validation)

## Rules

1. **Always read existing docs first** before dispatching sub-agents.
2. **Never delete documentation content.** Only append, correct, or restructure.
3. **Convention stability**: Once a convention is "已验证", it should NOT be changed unless proven wrong in a new discovery. Conventions are meant to converge.
4. **Convention layering**: Do not pile up trivial details. Keep conventions at the level described in `docs/CODING-CONVENTIONS.md` (architecture → patterns → style, 3 tiers only).
5. **Index must stay in sync** with actual doc files.
6. **Each module doc is autonomous**: Sub-agents own their module's doc format details. The master only enforces the shared SPEC.
