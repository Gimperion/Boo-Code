import { type ArtifactType, FIDELITY_LADDERS, defaultFidelity } from "@roo-code/types"

const ARTIFACT_LABELS: Record<ArtifactType, string> = {
	prose: "prose (a component's main.md)",
	outline: "outline (outline.md or a component's plans/outline.md)",
	foundation: "foundation (.boo/foundation.md)",
}

/**
 * The fidelity contract injected into the system prompt of any agent whose
 * mode declares an `artifact` type. It binds the agent to the artifact's
 * current fidelity level and makes gap markers — not invention — the required
 * response to anything unestablished.
 * (planning/2026-07-10-user-experience-vision.md §3–4)
 */
export function getFidelityContractSection(artifact: ArtifactType): string {
	const ladder = FIDELITY_LADDERS[artifact]
	const ladderPath = ladder.map((level) => level.slug).join(" → ")

	const levelLines = ladder
		.map((level) => {
			const omits = level.omits ? ` Deliberately omits: ${level.omits}` : ""
			return `- **${level.slug}**: ${level.definition}${omits}`
		})
		.join("\n")

	return `Fidelity Contract:
The artifact you work on — ${ARTIFACT_LABELS[artifact]} — carries an explicit fidelity level: ${ladderPath}.

${levelLines}

Your brief states the fidelity you are working at (and, for a revision, the target level). If the brief is silent, read the \`fidelity:\` key from the artifact's frontmatter; if that is also absent, assume ${defaultFidelity(artifact)}.

These rules override any instinct to be thorough:
1. Never render above the working fidelity. Producing detail a level deliberately omits is a defect, not a courtesy — a sketch that arrives fully fleshed out is wrong even if every sentence is good.
2. Where your brief, the writer's steering, and established canon are silent on something the work needs, write an inline gap marker — \`[gap: <the specific question>]\` — instead of inventing an answer. A gap marker is correct, praiseworthy output; invented filler is the failure mode this contract exists to prevent.
3. Raising fidelity is the writer's decision, never yours. Do not volunteer to develop, expand, or polish beyond what was asked, and do not remove or answer a gap marker unless your brief or the writer resolves it.`
}
