import { useState } from "react"
import { useTranslation } from "react-i18next"

import type { Annotation, AnnotationKind } from "@roo/manuscriptViewerMessages"

import { cn } from "@src/lib/utils"

import type { CapturedSelection } from "./selection"

interface AnnotationComposerProps {
	captured: CapturedSelection
	existing?: Annotation
	anchorRect: { top: number; left: number }
	onSave: (annotation: Annotation) => void
	onCancel: () => void
}

export const AnnotationComposer = ({ captured, existing, anchorRect, onSave, onCancel }: AnnotationComposerProps) => {
	const { t } = useTranslation("manuscriptViewer")
	const [comment, setComment] = useState(existing?.comment ?? "")
	const [kind, setKind] = useState<AnnotationKind>(existing?.kind ?? "comment")

	const handleSave = () => {
		if (!comment.trim()) {
			return
		}
		const now = new Date().toISOString()
		onSave({
			id: existing?.id ?? crypto.randomUUID(),
			anchor: existing?.anchor ?? captured.anchor,
			comment: comment.trim(),
			kind,
			status: existing?.status ?? "open",
			createdAt: existing?.createdAt ?? now,
			updatedAt: now,
			...(existing?.sentTaskId ? { sentTaskId: existing.sentTaskId } : {}),
		})
	}

	const top = Math.min(anchorRect.top + 8, window.innerHeight - 260)
	const left = Math.min(anchorRect.left, window.innerWidth - 400)

	return (
		<div
			className="fixed z-50 w-96 border border-vscode-panel-border bg-vscode-editorWidget-background p-3 shadow-lg"
			style={{ top, left }}>
			<div className="mb-2 border-l-2 border-ms-gold pl-2 text-xs italic text-vscode-descriptionForeground">
				&ldquo;
				{captured.quotePlainText.length > 140
					? `${captured.quotePlainText.slice(0, 140)}…`
					: captured.quotePlainText}
				&rdquo;
			</div>
			<div className="mb-2 flex gap-1">
				{(["comment", "rewrite"] as const).map((option) => (
					<button
						key={option}
						className={cn(
							"cursor-pointer rounded-none border px-2 py-0.5 text-xs uppercase tracking-[0.08em]",
							kind === option
								? "border-ms-gold bg-ms-gold/20 text-ms-ink"
								: "border-vscode-panel-border bg-transparent text-vscode-descriptionForeground",
						)}
						onClick={() => setKind(option)}>
						{t(`composer.kind.${option}`)}
					</button>
				))}
			</div>
			<textarea
				autoFocus
				className="mb-2 h-24 w-full resize-y border border-vscode-panel-border bg-vscode-input-background p-2 font-display text-sm text-vscode-input-foreground outline-none"
				placeholder={kind === "rewrite" ? t("composer.placeholderRewrite") : t("composer.placeholderComment")}
				value={comment}
				onChange={(e) => setComment(e.target.value)}
				onKeyDown={(e) => {
					if (e.key === "Escape") {
						onCancel()
					} else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
						handleSave()
					}
				}}
			/>
			<div className="flex justify-end gap-2">
				<button
					className="cursor-pointer rounded-none border border-vscode-panel-border bg-transparent px-3 py-1 text-xs uppercase tracking-[0.08em] text-vscode-descriptionForeground"
					onClick={onCancel}>
					{t("composer.cancel")}
				</button>
				<button
					className="cursor-pointer rounded-none border border-ms-gold bg-ms-gold/20 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-ms-ink disabled:cursor-default disabled:opacity-40"
					disabled={!comment.trim()}
					onClick={handleSave}>
					{t("composer.save")}
				</button>
			</div>
		</div>
	)
}
