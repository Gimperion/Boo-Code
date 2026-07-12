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
}

/**
 * The project's shape, permanently visible. Phase A shows the fixed
 * foundation/outline/components structure; fidelity badges, gap counts, and
 * note counts land in Phase B.
 */
export const DeskNavigator = ({ items, activeId, onOpen }: DeskNavigatorProps) => {
	const { t } = useTranslation("desk")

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
						<li key={item.id}>
							<button
								className={cn(
									"flex w-full cursor-pointer items-center gap-2 border-none bg-transparent px-4 py-1.5 text-left text-sm text-ms-ink hover:bg-vscode-list-hoverBackground",
									item.id === activeId && "bg-vscode-list-activeSelectionBackground",
								)}
								onClick={() => onOpen(item.id)}>
								<span
									className={cn(
										"codicon",
										KIND_ICONS[item.kind],
										"text-vscode-descriptionForeground",
									)}
								/>
								<span className="truncate">{item.label}</span>
							</button>
						</li>
					))}
				</ul>
			)}
		</nav>
	)
}
