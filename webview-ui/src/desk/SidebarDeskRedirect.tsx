import { PanelRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { vscode } from "@src/utils/vscode"
import { Button } from "@src/components/ui"

import { Tab, TabContent } from "../components/common/Tab"

/**
 * Shown in the sidebar chat view in a Boo workspace instead of the chat UI —
 * the Desk is the only bound chat surface there (planning/2026-07-11-unified-workspace.md §3.3/§5).
 */
const SidebarDeskRedirect = () => {
	const { t } = useTranslation("desk")

	return (
		<Tab>
			<TabContent className="flex flex-col gap-4 p-6 justify-center">
				<PanelRight className="size-8" strokeWidth={1.5} />
				<h2 className="mt-0 mb-0 text-xl">{t("sidebarRedirect.heading")}</h2>
				<p className="text-base text-vscode-foreground">{t("sidebarRedirect.body")}</p>
				<div className="mt-2 flex gap-2 items-center">
					<Button onClick={() => vscode.postMessage({ type: "openDesk" })} variant="primary">
						{t("sidebarRedirect.openDesk")}
					</Button>
				</div>
			</TabContent>
		</Tab>
	)
}

export default SidebarDeskRedirect
