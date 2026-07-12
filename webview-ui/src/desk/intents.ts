import type { TFunction } from "i18next"

import type { DeskAction } from "./deriveActions"

/** The button caption for a state-derived action. */
export function actionLabel(t: TFunction, action: DeskAction): string {
	switch (action.kind) {
		case "interview":
			return t("home.actions.interview")
		case "sketchStructure":
			return t("home.actions.sketchStructure")
		case "developFromNotes":
			return t("home.actions.developFromNotes", { label: action.label, count: action.noteCount })
		case "resume":
			return t("home.actions.resume", { label: action.label })
		case "sketchComponent":
			return t("home.actions.sketchComponent", { label: action.label })
	}
}

/**
 * The pre-composed concierge intent an action drops into the chat box —
 * written in the writer's voice, editable before send.
 */
export function intentText(t: TFunction, action: DeskAction): string {
	switch (action.kind) {
		case "interview":
			return t("home.intents.interview")
		case "sketchStructure":
			return t("home.intents.sketchStructure")
		case "developFromNotes":
			return t("home.intents.developFromNotes", { label: action.label, count: action.noteCount })
		case "resume":
			return t("home.intents.resume", { label: action.label })
		case "sketchComponent":
			return t("home.intents.sketchComponent", { label: action.label })
	}
}
