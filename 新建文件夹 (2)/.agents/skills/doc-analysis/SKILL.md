---
name: doc-analysis
description: "Core skill for analyzing VS Code source modules and generating standardized documentation. Used by documentation agents to scan project folders, extract architecture, dependencies, design patterns, and coding conventions. Outputs docs conforming to docs/SPEC.md format."
---

# Module Documentation Analysis Skill

A skill for scanning VS Code source code modules and producing standardized documentation that conforms to the project's documentation specification (`docs/SPEC.md`).

## When to Use This Skill

Use this skill when:

- Generating or updating documentation for a source module
- Scanning a project folder to extract architecture information
- Analyzing module dependencies and design patterns
- Cross-validating coding conventions across modules

## Prerequisites

- Read `docs/SPEC.md` to understand the documentation format
- Read `docs/templates/MODULE-TEMPLATE.md` for the output template
- Read `docs/CODING-CONVENTIONS.md` for existing conventions

## Analysis Workflow

### Phase 1: Module Survey

1. **List the module directory** to understand its file structure
2. **Identify sub-layers**: Look for `common/`, `browser/`, `node/`, `electron-main/`, `electron-sandbox/` subdirectories — these represent platform-specific implementations
3. **Find the entry point**: Look for `*.contribution.ts` files (for `workbench/contrib/*`) or main barrel exports
4. **Note the test directory**: Usually `test/` alongside the source

### Phase 2: Architecture Extraction

Focus on **relationships**, not line-by-line code:

1. **Scan exports**: Read main index/barrel files to identify public API surface
2. **Identify service interfaces**: Search for `I*Service` interfaces and their `createDecorator` registration
3. **Map dependencies**: Check constructor parameters with `@I*Service` decorators
4. **Identify contribution points**: Look for `registerAction2`, `Registry.as`, `registerSingleton`, `MenuRegistry`, `CommandsRegistry`
5. **Note design patterns**:
   - Contribution pattern (registers commands/views/menus)
   - Service pattern (interface + implementation + DI registration)
   - Disposable pattern (lifecycle management)
   - Event pattern (`Event<T>`, `Emitter<T>`)
   - Observable pattern (`IObservable<T>`, `derived()`)

### Phase 3: Dependency Graph

Build the dependency table by checking:

1. **Import statements**: What modules does this module import from?
2. **Service injections**: What services are injected via DI?
3. **Exports consumed by others**: Search for imports of this module's path across the codebase

### Phase 4: Coding Convention Extraction

When analyzing code patterns:

1. **Only record a convention if it appears consistently in 2+ modules**
2. **Focus on structural patterns**, not syntactic details already in eslint
3. **Example conventions to look for**:
   - How services are registered (singleton vs. instance)
   - How contributions are structured
   - How tests are organized
   - How errors are handled
   - How localization is done

### Phase 5: Document Generation

1. Copy `docs/templates/MODULE-TEMPLATE.md` as the starting point
2. Fill in all required sections following `docs/SPEC.md`
3. Run the validator: `node --experimental-strip-types docs/validator/validate.ts <output-file>`
4. Fix any validation errors before finalizing

## Output Format

The output MUST:

- Start with valid YAML frontmatter (all required fields populated)
- Contain all 6 required sections in correct order
- Use Mermaid or ASCII art in the Architecture section
- Use tables in the Dependencies and Public API sections
- Include at least one entry in the Changelog section

## Depth Guidelines

| Area               | Depth     | What to capture                                                 |
| ------------------ | --------- | --------------------------------------------------------------- |
| Architecture       | High      | Layer structure, key abstractions, class relationships          |
| Dependencies       | High      | All service injections, cross-module imports                    |
| Public API         | Medium    | Interfaces, main classes, key functions (skip internal helpers) |
| Design Patterns    | Medium    | Pattern name + where applied + why                              |
| Function internals | Low       | Only capture function signatures, not implementation details    |
| Coding Conventions | Selective | Only when cross-validated across 2+ modules                     |

## Phase 6: Reader Verification

After documentation is generated or updated, a **Reader/Verifier Agent** (`doc-reader-verify`) evaluates the output quality. This phase is NOT performed by the scan agents — it is orchestrated by the master agent.

### Verification Methodology

1. **Completeness audit** — Score each module doc on 6 dimensions (structure, concepts, dependencies, API, architecture visualization, patterns). Pass threshold: 70/100.
2. **Onboarding simulation** — Can a newcomer navigate from the index to a module doc and understand the module's purpose, code location, and conventions?
3. **Feature requirement simulation** — Hypothesize 3 realistic feature requirements (simple/medium/complex) and trace their implementation flow through the docs. Can a developer find all the information needed?
4. **Gap analysis** — Identify missing content, incomplete sections, and broken cross-references. Produce actionable re-scan recommendations.

### Re-scan Loop

If the reader verdict is **PARTIAL** or **FAIL**:

1. The reader outputs precise re-scan instructions (which modules, what depth, what focus areas)
2. The master agent dispatches targeted sub-agent scans to fill the gaps
3. After re-scan, the reader verifies again
4. The loop repeats until the verdict is **PASS** or the master agent decides to accept PARTIAL

### Key Principle

The reader agent does NOT write documentation. It only reads and evaluates. The separation between **writer** (scan agents) and **reviewer** (reader agent) ensures quality through independent verification.

## Important Notes

- **Do NOT analyze function body logic line-by-line.** Focus on what functions do, not how.
- **Do NOT duplicate conventions** already in `docs/CODING-CONVENTIONS.md`. Reference them instead.
- **Always run the validator** after generating or updating a document.
- **Use relative links** when cross-referencing other module docs.
- **Incremental updates only**: When updating existing docs, append to sections, never delete existing content.
