import { StrictMode, Suspense, lazy } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import "../node_modules/@vscode/codicons/dist/codicon.css"

import { getHighlighter } from "./utils/highlighter"

// The chat sidebar and the manuscript viewer share this bundle; the host's
// HTML shell picks the app via data-boo-app on #root.
const rootEl = document.getElementById("root")!
const booApp = rootEl.dataset.booApp

const App = lazy(() => import("./App"))
const ManuscriptViewerApp = lazy(() => import("./manuscript-viewer/ManuscriptViewerApp"))

if (booApp !== "manuscript-viewer") {
	// Initialize Shiki early to hide initialization latency (async)
	getHighlighter().catch((error: Error) => console.error("Failed to initialize Shiki highlighter:", error))
}

createRoot(rootEl).render(
	<StrictMode>
		<Suspense fallback={null}>{booApp === "manuscript-viewer" ? <ManuscriptViewerApp /> : <App />}</Suspense>
	</StrictMode>,
)
