# Boo Code Changelog

All notable changes to Boo Code will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and Boo Code uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> **Note:** Boo Code is a fork of Zoo Code. For the full history prior to version 3.56.0, see the [Zoo Code repository](https://github.com/Zoo-Code-Org/Zoo-Code).

---

## 3.64.2

### Added

- **Resizable conversation rail:** the Desk's chat/annotations rail can now be dragged wider from its left edge; its previous fixed width is the new minimum.

### Changed

- **Manuscript body text is larger, again:** another size step up on the Desk's prose rendering.
- **Outline suppressed once prose is polished:** a component's outline row disappears from the Project navigator once its draft reaches `polished` fidelity — a finished component no longer points back at its own scaffolding.

## 3.64.1

### Added

- **Component reading order:** the Desk's Project navigator now orders components by a `components:` list persisted in `workspace.boo.md`, kept in sync automatically as components are added or removed. Discovery itself is also numerically sorted, so `chapter-2` sorts before `chapter-14` even before the manifest catches up.
- **Migrate agent:** a new `migrate` specialist brings older projects up to the current workspace format — adding missing `component.boo.md` files, renaming stray draft files to `main.md`, and fixing reading order — auditing and proposing before it writes anything, and never touching prose. Delegate to it from Collaborate ("fix my repo," "components are missing") or select it directly from the mode picker.

### Changed

- **Manuscript body text is larger:** prose in the Desk's document region rendered noticeably smaller than headers; body text now renders at a larger size for easier reading.

## 3.64.0

The unified workspace release: one document-review-centric surface — **the Desk** — where the writer reads, annotates, and talks to the AI, replacing the toggle-dance between the chat sidebar, the manuscript tab, and pop-ups.

### Added

- **The Desk:** opening a Boo workspace now opens a single editor-area panel with three regions — a project navigator on the left, the rendered manuscript in the center, and the conversation rail on the right. It restores across window reloads, and the editor group is locked so opening files from the explorer doesn't cover it. Every artifact is still a plain markdown file; the explorer and raw text editors remain the source view.
- **The navigator is Project Home:** the left rail shows the project's real shape — foundation, project outline, and each component (expandable to outline + draft) — with live state on every row: fidelity badge, word count, open gap count, unresolved note count, and a project-wide gap tally. Foundation, outlines, and drafts all render and annotate in the document region; no per-file editor associations needed.
- **Gap markers are clickable:** `[gap: …]` and `[gap-waived: …]` markers render as first-class affordances in the manuscript — click one to take it up in the conversation rail.
- **Home and the next move:** with no document selected, the center column shows a landing state that reads the workspace and proposes the next move — "Start with an interview," "Sketch the project's structure," "Develop Chapter 2 from your 3 notes," or a resume pointer to where the last session left off. Action buttons pre-compose a concierge message into the chat box, editable before you send it.
- **Tabbed conversation rail:** the right rail houses the full chat and the current document's annotations as tabs of one column — comment→revise flows surface there, in place, instead of yanking focus to the sidebar.
- **The sidebar points to the Desk:** in a Boo workspace the activity-bar chat view no longer mounts a second copy of the chat — it shows a "Your desk is open" redirect with a button that reveals (or creates) the Desk, which is now the workspace's only bound chat surface.
- **Open in Boo:** right-click a `main.md` or `outline.md` in the explorer (or run "Open in Boo" from the palette on the active file) to jump straight to that document in the Desk's navigator. A companion "Open Desk" command reveals the Desk without targeting a document.

### Changed

- **Revise now composes, it doesn't dispatch:** the Revise button packages your open annotations into a handoff brief and drops it into the Desk's chat composer — editable, sent by you — instead of silently starting a Revise task. This is the same delegation grammar Home's action buttons use: the AI never sends a message on your behalf.
- **Mode picker hidden in Boo workspaces:** Collaborate is the sole chat entry point, so the composer's mode picker is gone by default (specialists remain fully configurable in `.boo/agents.yaml`). The new `boo-code.showModePicker` setting brings it back for power users; outside a Boo workspace the picker is always shown.

### Removed

- **Standalone manuscript custom editor retired:** the rendered, annotatable manuscript view now lives exclusively in the Desk's document region. Boo no longer writes a `workbench.editorAssociations` entry for `components/*/main.md`, so those files open as plain markdown outside the Desk.

Non-Boo workspaces are unchanged: the Desk never appears, and the inherited chat behaves as before.

## 3.63.0

### Added

- **Fidelity levels:** every renderable artifact now carries an explicit resolution level in its frontmatter — prose runs `scaffold → draft → polished`, outlines run `sketch → developed → confirmed`, the foundation runs `drafted → confirmed`. Agents are contractually bound to the level: a sketch outline is labels plus a line or two per section, a scaffold beat is gestural prose under a word ceiling, and rendering above the working level is treated as a defect. Raising a section's fidelity is always your move, never the AI's.
- **Gap markers:** where the brief, your steering, and canon are silent, agents now write an inline `[gap: …]` marker instead of inventing filler — blanks are first-class, greppable, and the correct output. Gaps gate fidelity raises (a section can't go past `draft`/`developed` with open gaps) unless you explicitly waive one, which rewrites it as `[gap-waived: …]` so it's tracked separately.
- **`artifact` field in `.boo/agents.yaml`:** each agent entry can declare which fidelity ladder governs its output (`prose`, `outline`, or `foundation`); declaring one injects the fidelity contract for that ladder into the agent's system prompt. The scaffolded template sets it for Outline, Draft, Revise, and Interview.
- **Fidelity-aware handoffs:** the Collaborate concierge reads the current fidelity from frontmatter before delegating, states it (and any raise target) in every handoff brief, surfaces a component's open gaps as the session agenda, and routes canon-worthy gap answers to the Update specialist. Revise understands "raise to \<level\>" briefs — the one standing authorization to rewrite a section, scoped to the named section and driven by your notes and gap answers.

### Changed

- **Draft and Outline default low:** Draft writes new beats at the component's current fidelity (`scaffold` if unset) — its craft deliberations become decisions to note rather than effects to render until you raise the level. Outline defaults to `sketch`; beat functions, continuity dependencies, and relative weight arrive only when you raise it to `developed`. Interview now stamps `.boo/foundation.md` with `fidelity: drafted` and leaves confirmation to your review.

## 3.62.0

### Added

- **Manuscript viewer:** `components/*/main.md` now opens in a rendered, annotatable prose viewer inside Boo workspaces (an "Open in text editor" button and VS Code's "Reopen Editor With…" get you back to raw markdown). Select any passage to attach a margin comment or a suggested rewrite; annotations are stored in an `annotations.json` sidecar next to `main.md` (the manuscript itself stays clean) and re-anchor automatically when the prose changes, with vanished passages honestly marked "orphaned."
- **Revise button:** the viewer's Revise button packages all open annotations into a handoff brief andG starts a task in the Revise agent (respecting its per-agent `model` profile), which makes surgical edits to `main.md`. Dispatched annotations move to a "sent" group and can be cleared once you're happy with the result.
- **Open in editor tab by default:** in Boo workspaces the chat now opens in an editor tab on startup instead of the activity-bar sidebar, controlled by the new `boo-code.defaultView` setting (`editor` by default; set to `sidebar` for the old behavior).

- **Per-agent model selection in `.boo/agents.yaml`:** each agent entry now supports a `model` field naming an API configuration profile. When the concierge delegates to that agent, the sub-agent session runs on the named profile; leaving `model` blank (the default in the scaffolded template) makes the sub-agent inherit whatever profile the dispatching agent is using. If the named profile doesn't exist, a warning is shown and the sub-agent falls back to the inherited profile. Model selection is applied by the extension host — agents no longer read `.boo/config.yaml` to pick models for delegation.

### Changed

- **Draft agent instructions improved:** the scaffolded Draft specialist now deliberates before writing (emotional work of the beat, pacing, sensory grounding, character voice, continuity with surrounding prose), varies sentence structure, and mirrors the style of the existing narrative.

## 3.61.0

### Added

- **Collaborate mode becomes a concierge:** Collaborate now detects when your request matches a specialized sub-agent (Outline, Draft, Knowledge Lookup, etc.), composes a handoff brief, and delegates to it — you converse inside the sub-agent session as long as needed, then land back in Collaborate with a structured summary when it's done.
- **User-editable sub-agents:** Sub-agent behavior is now defined in `.boo/agents.yaml`, a plain YAML file scaffolded into every new Boo workspace (with `.roomodes` still honored as a fallback in non-Boo workspaces, for fork compatibility). Two new optional fields drive the concierge flow:
    - `inputs` — tells the concierge what the handoff brief must contain when delegating to this agent
    - `doneWhen` — tells the sub-agent when it should propose completion
    - Editing the file live-updates available agents; no extension update needed to change the writing workflow
- **Visible handoff:** Before delegating, the concierge always surfaces the full handoff brief as a readable card for you to approve or reject — no silent delegation. Rejecting keeps you in Collaborate so you can redirect before the sub-agent spawns.
- **Session breadcrumb and exit controls:** While a sub-agent session is active, the chat header shows a `Collaborate › Outlining`-style breadcrumb with **Done** and **Abandon** controls — Done wraps up the session now (even if its completion criteria aren't met yet), Abandon ends it without reporting results and returns you to Collaborate. Switching modes via the selector is blocked with a notice while a session is active, so you can't accidentally lose in-progress delegated work.
- **Validate agents:** New "Validate agents" action in the Modes settings config menu checks `.boo/agents.yaml` (or `.roomodes`) and reports friendly errors (invalid YAML, schema issues, duplicate slugs) plus quality warnings — missing `whenToUse` (agent invisible to the concierge), missing `inputs`/`doneWhen` (low-quality delegation) — without needing to reload the workspace to find out something's wrong.

### Changed

- **Sub-agent completion summaries are now structured by convention:** every sub-agent's `attempt_completion` result states what was created or changed, decisions made with the writer, unresolved threads, and any pending canon proposals — so the concierge (and you) get a consistent report back regardless of which agent ran.
- **"Edit Project Modes" now resolves the right file automatically:** the settings button no longer assumes `.roomodes` — it asks the extension host to resolve `.boo/agents.yaml` vs `.roomodes` based on the current workspace, so Boo-workspace writers no longer risk creating a stray `.roomodes` file.

### Fixed

- Sub-agents (delegated child sessions) could previously call `new_task` themselves, allowing nested delegation the design never intended. `new_task` now fails with a clear message when invoked from inside a delegated session — only the top-level concierge conversation can delegate.

## 3.60.1

### Added

- **Brainstorm Mode:** New mode for open-ended, big-picture project development after the foundation is established. Engages flexibly with whatever is on the writer's mind instead of redirecting "out of scope" topics, and offers to hand off to Outline when the structural picture has genuinely settled.

### Changed

- **Outline Mode is now sub-agent only:** Its `whenToUse` discourages direct switching — it is spawned via sub-task by Collaborate (and now Brainstorm). Users are pointed to Brainstorm for project-level planning and Collaborate for writing.
- **Knowledge Lookup delegation across modes:** Collaborate, Brainstorm, and Outline no longer bulk-read the `knowledge/` detail files. They read the lightweight `glossary.md` index inline and delegate fact-finding to the Knowledge Lookup sub-agent, keeping the main thread light. A new `knowledge_lookup.model` field in `.boo/config.yaml` lets lookups run on a cheaper model.
- **Knowledge Lookup favors targeted grep:** Instructions now encourage grepping the grep-friendly knowledge files and reading only matching sections, then returning a synthesized, self-contained report. Callers are guided to pass fully-formed questions rather than bare keywords.
- **Collaborate pre-draft exploration is more free-form:** Before the structured drafting process, Collaborate now opens a relaxed, multi-turn back-and-forth to clarify section details with the user, rather than a single orienting question.

## 3.60.0

### Added

- **Claude Fable 5:** New Anthropic model available across Anthropic, Bedrock, and Vertex providers
- **OpenAI GPT-5.5:** Added GPT-5.5 to the OpenAI provider
- **Gemini 3.5 Flash:** Added Gemini 3.5 Flash to the Gemini provider
- **Semble Embedding Provider:** Local on-the-fly embedding provider for code indexing — no external API required
- **VS Code Terminal Shell Override:** New setting to control which shell profile is used in the integrated terminal
- **Configurable Chat Font Size:** Slider in UI settings to adjust chat panel font size (8–32px)
- **GitHub-Style Alerts:** Webview now renders `> [!NOTE]`, `> [!WARNING]`, `> [!TIP]`, `> [!IMPORTANT]`, and `> [!CAUTION]` blocks as styled callout boxes
- **Configurable Max Output Tokens for GLM Models:** Models with adjustable output limits now show a dedicated max output tokens slider
- **WorkspacePathResolver:** Symlink-aware path canonicalization for rules and instructions files
- **Per-Mode MCP Server Restrictions:** Configure an allowlist per mode to restrict which MCP servers are active
- **LiteLLM Reasoning Field Support:** LiteLLM streaming responses now surface `reasoning_content` and `reasoning` fields from models like DeepSeek R1
- **Show Ripgrep Diagnostic Command:** New command palette entry that generates a ripgrep diagnostic report for troubleshooting
- **Terminal Profile Settings Redesign:** Unified dropdown with "Follow VS Code" option, profile selector, and configure button

### Fixed

- Chat window running out of memory when transcript grows large
- Relative symlinks in rules files not resolving correctly
- Removed unsupported `--no-absolute-filenames` tar argument in Semble downloader

---

## 3.59.2

### Added

- **Collaborate Mode: Sub-Agent Drafting:** Beat prose is now delegated to a draft-mode sub-agent rather than written directly by the orchestrator
    - Orchestrator builds a structured sub-task message containing the beat description, a directorial brief (synthesized from user steering, style guidance, and editorial judgment), and trailing context from `main.md` (~3000 tokens)
    - Sub-agent appends prose to `main.md` and returns; orchestrator resumes the turn loop at the mark-drafted step
    - Optional `drafting_profile` setting in `.boo/config.yaml` specifies a Roo Code API provider profile for sub-agent tasks — allows a different model for drafting without changing the main conversation model
    - Blank or absent `drafting_profile` inherits the active profile (zero-friction default)
    - `.boo/config.yaml.example` template committed for easy onboarding; actual config file is gitignored

### Changed

- **Custom Modes:** Removed upstream zoo/developer placeholder modes (`translate`, `issue-fixer`, `pr-fixer`, `merge-resolver`, etc.) from `.roomodes`; replaced with a minimal `example-mode` template

---

## 3.59.1

### Added

- **Collaborate Mode:** New writing mode that merges outlining and drafting into a turn-by-turn conversational loop
    - Human-driven: agent proposes each move before writing, waits for go-ahead or steering input
    - Intake interview establishes component scope, session goal, and constraints; branches into fresh/continue/existing-plan workflows
    - Living beat list (`plan-collaborate-<N>.md`) tracks drafted/completed states with per-beat decision notes for cold-restart continuity
    - Session-end review surfaces issues noticed, flags new lore for Develop mode, and writes a handoff note to `notes/`
    - File access scoped to component `main.md`, `plans/plan-collaborate-*.md`, and `notes/` — no writes to `knowledge/` or `.boo/`
    - Compatible with existing Outline → Collaborate workflow (consumes existing plan files) or standalone Collaborate-only sessions

---

## 3.58.1

### Added

- **Context Loading:** Automatic discovery and injection of workspace context into system prompts
    - Load workspace metadata (`.boo/instructions.md`, `.boo/style.md`, `workspace.boo.md`)
    - Detect active component from file path with explicit override capability
    - Load active component context (`component.boo.md`, active plan from `plans/` directory)
    - Load knowledge files from `knowledge/` directory with `.booignore` filtering
    - Context prioritization: workspace + component always preserved; knowledge trimmed first on token limit
    - Context formatted and injected into system prompt for consistent AI behavior across conversation

---

## 3.58.0

### Changed

- **Writing Modes:** Completely redesigned mode system for long-form writing workflows
    - Replaced developer modes (Architect, Code, Ask, Debug, Orchestrator) with five writing-focused modes
    - New modes: **Interview** (persistent entry point, now default), **Outline** (planning/structure), **Draft** (prose execution), **Revise** (editing/refinement), **Develop** (knowledge base expansion)
    - Each mode has task-specific tool access, role definitions, and custom instructions
    - Interview is the hub; users manually switch to specialist modes for focused work
    - Tool access aligned with workflow: Interview reads all/writes to `.boo/` and `knowledge/`; Draft reads plan + style, writes `main.md`; Revise reads broadly, edits `main.md`; Develop expands `knowledge/` files; Outline reads broadly, writes plan docs

---

## 3.57.1

### Added

- Workspace management: detect, initialize, and manage Boo Code writing workspaces (`workspace.boo.md`, `.boo/`, `knowledge/`, `components/`)
- `boo.workspace.init` command scaffolds a new workspace; status bar prompt appears in non-workspace folders
- Pillar path overrides via `workspace.boo.md` frontmatter (`meta`, `knowledge`, `components`)
- Component discovery by scanning `components/` for `component.boo.md` manifests

---

## 3.57.0

### Changes

- Fork from Zoo Code; rebrand to Boo Code under Anthologist Inc.

---

## 3.56.0

### Minor Changes

- Add Claude Opus 4.8 support across Anthropic, Bedrock, and Vertex providers (PR #386 by @vandre-sales)
- Add Opencode Go as a first-class provider (#172 by @vijay-0001, PR #319 by @proyectoauraorg)
- Add glm-5.1, kimi-k2.6, and deepseek-v4-pro models to the Fireworks provider (#198 by @DeCodeTheWeb, PR #231 by @proyectoauraorg)
- Show Zoo Code identity in outbound provider activity logs (#203 by @yfdyh000, PR #219 by @app/roomote)
- Fix API requests hanging indefinitely on VS Code 1.122.0+ (#381 by @greatgradz-svg, #382 by @abcxlab, PR #383 by @app/roomote)
- Fix terminal task cancellation so the running process is terminated when a task is cancelled (#245 by @proyectoauraorg, PR #261 by @proyectoauraorg)
- Fix terminal Ctrl+C retry so processes that need multiple SIGINT signals are properly stopped (#266 by @edelauna, PR #272 by @proyectoauraorg)
- Fix Gemini provider to honor custom model IDs instead of falling back to the default (#227 by @notoccupy2023-design, PR #317 by @proyectoauraorg)
- Fix truncated Grok diffs caused by missing diff markers (#186 by @jcalfee, PR #230 by @proyectoauraorg)
- Fix PowerShell detection on Windows when no shell profile is configured (#82 by @rossdonald, PR #239 by @proyectoauraorg)
- Fix Vertex AI warning when the Google Cloud Credentials field receives a file path instead of JSON (PR #294 by @0xMink)
- Rename Zoo Code in VS Code code actions (#328 by @rrewll, PR #329 by @rrewll)
- Localize VS Code code action commands (#334 by @edelauna, PR #339 by @rrewll)
- Migrate webview build to Vite 8 (PR #214 by @maxdewald)
- Add comprehensive unit tests for AskFollowupQuestionTool and ListFilesTool (#206 by @app/roomote, PR #212, #213 by @proyectoauraorg)
- Update `diff` to v5.2.2 for a security fix (PR #173 by @app/renovate)
- Update `i18next-http-backend` to v3.0.5 for a security fix (PR #174 by @app/renovate)
- Update `fast-xml-parser` to v5.7.0 for a security fix (PR #175 by @app/renovate)
- Update `simple-git` to v3.36.0 for a security fix (PR #182 by @app/renovate)
- Update `uuid` and pin esbuild/rollup/vite for a security fix (PR #205 by @app/renovate)
- Update `turbo` to v2.9.14 for a security fix (PR #236 by @app/renovate)
