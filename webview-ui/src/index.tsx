import { StrictMode, Suspense, lazy } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import "../node_modules/@vscode/codicons/dist/codicon.css"

import { getHighlighter } from "./utils/highlighter"

// The chat sidebar, the manuscript viewer, and the Desk share this bundle;
// the host's HTML shell picks the app via data-boo-app on #root.
const rootEl = document.getElementById("root")!
const booApp = rootEl.dataset.booApp

const App = lazy(() => import("./App"))
const ManuscriptViewerApp = lazy(() => import("./manuscript-viewer/ManuscriptViewerApp"))
const DeskApp = lazy(() => import("./desk/DeskApp"))

if (booApp !== "manuscript-viewer") {
	// Initialize Shiki early to hide initialization latency (async). The Desk
	// hosts the chat app, so it needs the highlighter too.
	getHighlighter().catch((error: Error) => console.error("Failed to initialize Shiki highlighter:", error))
}

const app = booApp === "manuscript-viewer" ? <ManuscriptViewerApp /> : booApp === "desk" ? <DeskApp /> : <App />

createRoot(rootEl).render(
	<StrictMode>
		<Suspense fallback={null}>{app}</Suspense>
	</StrictMode>,
)
