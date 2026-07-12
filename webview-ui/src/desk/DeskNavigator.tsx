import { useMemo } from "react"
import { useTranslation } from "react-i18next"

import type { DeskNavItem } from "@roo/booDeskMessages"

import { cn } from "@src/lib/utils"

import type { DeskAction } from "./deriveActions"
import { intentText } from "./intents"

interface DeskNavigatorProps {
	items: DeskNavItem[]
	activeId?: string
	onOpen: (id: string) => void
	/** Drop a pre-composed concierge intent into the chat rail. */
	onIntent: (text: string) => void
	/** Collapse the navigator column (the Desk shell owns the collapsed state). */
	onCollapse: () => void
}

const KIND_ICONS: Record<DeskNavItem["kind"], string> = {
	foundation: "codicon-symbol-structure",
	outline: "codicon-list-tree",
	component: "codicon-book",
	componentOutline: "codicon-list-tree",
}

/**
 * The project's shape, permanently visible — the navigator *is* Project Home
 * (unified-workspace doc §2): every row carries fidelity, word count, open
 * gaps, and unresolved notes, and components expand into outline + draft.
 */
export const DeskNavigator = ({ items, activeId, onOpen, onIntent, onCollapse }: DeskNavigatorProps) => {
	const { t } = useTranslation("desk")

	const gapTotals = useMemo(
		() =>
			items.reduce(
				(totals, item) => ({
					open: totals.open + (item.openGaps ?? 0),
					waived: totals.waived + (item.waivedGaps ?? 0),
				}),
				{ open: 0, waived: 0 },
			),
		[items],
	)

	return (
		<nav className="flex h-full flex-col overflow-y-auto">
			<div className="flex items-center justify-between px-4 pb-2 pt-4">
				<span className="text-xs font-semibold uppercase tracking-[0.14em] text-vscode-descriptionForeground">
					{t("navigator.title")}
				</span>
				<button
					className="cursor-pointer border-none bg-transparent p-0 text-vscode-descriptionForeground hover:text-ms-ink"
					title={t("navigator.collapse")}
					onClick={onCollapse}>
					<span className="codicon codicon-chevron-left" />
				</button>
			</div>
			{items.length === 0 ? (
				<p className="px-4 text-sm text-vscode-descriptionForeground">{t("navigator.empty")}</p>
			) : (
				<ul>
					{items.map((item) => (
						<NavRow
							key={item.id}
							item={item}
							active={item.id === activeId}
							onOpen={onOpen}
							onIntent={onIntent}
						/>
					))}
				</ul>
			)}
			{(gapTotals.open > 0 || gapTotals.waived > 0) && (
				<div className="mt-auto shrink-0 border-t border-vscode-panel-border px-4 py-3 text-xs text-vscode-descriptionForeground">
					<span className="font-semibold uppercase tracking-[0.08em]">{t("navigator.gapsTitle")}</span>{" "}
					{t("navigator.gapsOpen", { count: gapTotals.open })}
					{gapTotals.waived > 0 && <> · {t("navigator.gapsWaived", { count: gapTotals.waived })}</>}
				</div>
			)}
		</nav>
	)
}

/** The vision doc's per-row state-derived action ("Sketch ▸" / "Develop ▸"). */
function rowAction(item: DeskNavItem): DeskAction | undefined {
	if (item.kind !== "component") {
		return undefined
	}
	if (item.missing) {
		return { kind: "sketchComponent", id: item.id, label: item.label }
	}
	if ((item.openNotes ?? 0) > 0) {
		return { kind: "developFromNotes", id: item.id, label: item.label, noteCount: item.openNotes ?? 0 }
	}
	return undefined
}

const NavRow = ({
	item,
	active,
	onOpen,
	onIntent,
}: {
	item: DeskNavItem
	active: boolean
	onOpen: (id: string) => void
	onIntent: (text: string) => void
}) => {
	const { t } = useTranslation("desk")
	const action = rowAction(item)

	const meta = [
		item.wordCount !== undefined && t("navigator.words", { count: item.wordCount }),
		!!item.openGaps && t("navigator.gaps", { count: item.openGaps }),
		!!item.openNotes && t("navigator.notes", { count: item.openNotes }),
	].filter((part): part is string => typeof part === "string")

	return (
		<li className={cn("flex items-stretch", active && "bg-vscode-list-activeSelectionBackground")}>
			<button
				className={cn(
					"flex min-w-0 flex-1 items-start gap-2 border-none bg-transparent px-4 py-1.5 text-left text-sm text-ms-ink",
					item.kind === "componentOutline" && "pl-9",
					item.missing
						? "cursor-default text-vscode-descriptionForeground"
						: "cursor-pointer hover:bg-vscode-list-hoverBackground",
				)}
				disabled={item.missing}
				onClick={() => onOpen(item.id)}>
				<span className={cn("codicon", KIND_ICONS[item.kind], "mt-0.5 text-vscode-descriptionForeground")} />
				<span className="flex min-w-0 flex-1 flex-col">
					<span className="flex items-baseline justify-between gap-2">
						<span className="truncate">{item.label}</span>
						{item.missing ? (
							<span className="shrink-0 text-xs italic text-vscode-descriptionForeground">
								{t("navigator.notStarted")}
							</span>
						) : (
							item.fidelity && (
								<span className="shrink-0 rounded-sm bg-ms-gold/15 px-1.5 text-[0.7rem] uppercase tracking-[0.08em] text-vscode-descriptionForeground">
									{item.fidelity}
								</span>
							)
						)}
					</span>
					{meta.length > 0 && (
						<span className="truncate text-xs text-vscode-descriptionForeground">{meta.join(" · ")}</span>
					)}
				</span>
			</button>
			{action && (
				<button
					className="shrink-0 cursor-pointer self-center border-none bg-transparent px-3 py-1 text-xs text-ms-accent hover:underline"
					onClick={() => onIntent(intentText(t, action))}>
					{action.kind === "sketchComponent" ? t("navigator.sketch") : t("navigator.develop")}
				</button>
			)}
		</li>
	)
}
