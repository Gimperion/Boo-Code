import { useMemo } from "react"
import { useTranslation } from "react-i18next"

import type { DeskNavItem, DeskResumePointer } from "@roo/booDeskMessages"

import { deriveDeskActions } from "./deriveActions"
import { actionLabel, intentText } from "./intents"

interface DeskHomeProps {
	items: DeskNavItem[]
	resume?: DeskResumePointer
	/** Drop a pre-composed concierge intent into the chat rail. */
	onIntent: (text: string) => void
}

/**
 * Home — the Desk's landing state when no document is selected (vision doc §6
 * relocated into the unified workspace). The navigator already *is* the
 * project's state; this column offers the next move, derived from that state,
 * as one click instead of the concierge's session-start interrogation.
 */
export const DeskHome = ({ items, resume, onIntent }: DeskHomeProps) => {
	const { t } = useTranslation("desk")
	const actions = useMemo(() => deriveDeskActions(items, resume), [items, resume])
	const [nextMove, ...others] = actions

	return (
		<div className="flex flex-1 flex-col items-center justify-center gap-8 overflow-y-auto px-8 py-10">
			<div className="flex flex-col items-center gap-2 text-center">
				<span className="font-manuscript text-2xl">{t("home.title")}</span>
				<p className="max-w-md text-sm text-vscode-descriptionForeground">
					{nextMove ? t("home.subtitle") : t("document.emptyBody")}
				</p>
			</div>

			{nextMove && (
				<div className="w-full max-w-md border border-vscode-panel-border bg-vscode-editorWidget-background px-6 py-5">
					<div className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-vscode-descriptionForeground">
						{t("home.nextMove")}
					</div>
					<p className="mb-4 font-manuscript text-base">{actionLabel(t, nextMove)}</p>
					<button
						className="cursor-pointer rounded-none border border-ms-accent bg-ms-accent px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-white"
						onClick={() => onIntent(intentText(t, nextMove))}>
						{t("home.start")}
					</button>
				</div>
			)}

			{others.length > 0 && (
				<div className="flex w-full max-w-md flex-col gap-1">
					<div className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-vscode-descriptionForeground">
						{t("home.alsoWaiting")}
					</div>
					{others.map((action, index) => (
						<button
							key={`${action.kind}-${index}`}
							className="cursor-pointer border-none bg-transparent px-0 py-1 text-left text-sm text-ms-ink hover:text-ms-accent"
							onClick={() => onIntent(intentText(t, action))}>
							{actionLabel(t, action)} ▸
						</button>
					))}
				</div>
			)}
		</div>
	)
}
