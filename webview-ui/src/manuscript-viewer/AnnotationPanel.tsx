import { useTranslation } from "react-i18next"

import type { ResolvedAnnotation } from "@roo/manuscriptViewerMessages"

import { cn } from "@src/lib/utils"

interface AnnotationPanelProps {
	annotations: ResolvedAnnotation[]
	activeAnnotationId?: string
	onJumpTo: (id: string) => void
	onEdit: (annotation: ResolvedAnnotation) => void
	onDelete: (id: string) => void
	onClearSent: () => void
}

export const AnnotationPanel = ({
	annotations,
	activeAnnotationId,
	onJumpTo,
	onEdit,
	onDelete,
	onClearSent,
}: AnnotationPanelProps) => {
	const { t } = useTranslation("manuscriptViewer")

	const groups: { key: string; title: string; items: ResolvedAnnotation[] }[] = [
		{ key: "open", title: t("panel.open"), items: annotations.filter((a) => a.status === "open") },
		{ key: "sent", title: t("panel.sent"), items: annotations.filter((a) => a.status === "sent") },
		{ key: "orphaned", title: t("panel.orphaned"), items: annotations.filter((a) => a.status === "orphaned") },
	]

	if (annotations.length === 0) {
		return (
			<div className="p-4 text-sm text-vscode-descriptionForeground">
				<div className="mb-1 text-xs font-semibold uppercase tracking-[0.14em]">{t("panel.title")}</div>
				{t("panel.empty")}
			</div>
		)
	}

	return (
		<div className="p-4">
			<div className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-vscode-descriptionForeground">
				{t("panel.title")}
			</div>
			{groups.map(
				(group) =>
					group.items.length > 0 && (
						<section key={group.key} className="mb-4">
							<div className="mb-2 flex items-center justify-between">
								<h3 className="text-xs uppercase tracking-[0.08em] text-vscode-descriptionForeground">
									{group.title} ({group.items.length})
								</h3>
								{group.key === "sent" && (
									<button
										className="cursor-pointer border-0 bg-transparent text-xs text-vscode-descriptionForeground underline"
										onClick={onClearSent}>
										{t("panel.clearSent")}
									</button>
								)}
							</div>
							{group.items.map((annotation) => (
								<article
									key={annotation.id}
									className={cn(
										"mb-2 cursor-pointer border border-vscode-panel-border p-2",
										annotation.status !== "open" && "opacity-60",
										annotation.id === activeAnnotationId && "border-ms-gold",
									)}
									onClick={() => annotation.resolvedOffset !== -1 && onJumpTo(annotation.id)}>
									<div className="mb-1 text-xs italic text-vscode-descriptionForeground">
										&ldquo;
										{annotation.anchor.quote.length > 80
											? `${annotation.anchor.quote.slice(0, 80)}…`
											: annotation.anchor.quote}
										&rdquo;
									</div>
									<div className="mb-1 text-sm">
										{annotation.kind === "rewrite" && (
											<span className="mr-1 text-xs font-semibold uppercase tracking-[0.08em] text-ms-gold">
												{t("panel.rewriteTag")}
											</span>
										)}
										{annotation.comment}
									</div>
									{annotation.status === "open" && (
										<div className="flex justify-end gap-2">
											<button
												className="cursor-pointer border-0 bg-transparent text-xs text-vscode-descriptionForeground underline"
												onClick={(e) => {
													e.stopPropagation()
													onEdit(annotation)
												}}>
												{t("panel.edit")}
											</button>
											<button
												className="cursor-pointer border-0 bg-transparent text-xs text-vscode-descriptionForeground underline"
												onClick={(e) => {
													e.stopPropagation()
													onDelete(annotation.id)
												}}>
												{t("panel.delete")}
											</button>
										</div>
									)}
								</article>
							))}
						</section>
					),
			)}
		</div>
	)
}
