import { useMemo } from "react"
import { useTranslation } from "react-i18next"

import type { DeskNavItem } from "@roo/booDeskMessages"

import { cn } from "@src/lib/utils"

interface DeskNavigatorProps {
	items: DeskNavItem[]
	activeId?: string
	onOpen: (id: string) => void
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
export const DeskNavigator = ({ items, activeId, onOpen }: DeskNavigatorProps) => {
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
			<div className="px-4 pb-2 pt-4 text-xs font-semibold uppercase tracking-[0.14em] text-vscode-descriptionForeground">
				{t("navigator.title")}
			</div>
			{items.length === 0 ? (
				<p className="px-4 text-sm text-vscode-descriptionForeground">{t("navigator.empty")}</p>
			) : (
				<ul>
					{items.map((item) => (
						<NavRow key={item.id} item={item} active={item.id === activeId} onOpen={onOpen} />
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

const NavRow = ({ item, active, onOpen }: { item: DeskNavItem; active: boolean; onOpen: (id: string) => void }) => {
	const { t } = useTranslation("desk")

	const meta = [
		item.wordCount !== undefined && t("navigator.words", { count: item.wordCount }),
		!!item.openGaps && t("navigator.gaps", { count: item.openGaps }),
		!!item.openNotes && t("navigator.notes", { count: item.openNotes }),
	].filter((part): part is string => typeof part === "string")

	return (
		<li>
			<button
				className={cn(
					"flex w-full items-start gap-2 border-none bg-transparent px-4 py-1.5 text-left text-sm text-ms-ink",
					item.kind === "componentOutline" && "pl-9",
					item.missing
						? "cursor-default text-vscode-descriptionForeground"
						: "cursor-pointer hover:bg-vscode-list-hoverBackground",
					active && "bg-vscode-list-activeSelectionBackground",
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
		</li>
	)
}
