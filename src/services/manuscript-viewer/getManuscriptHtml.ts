import * as fs from "fs"
import * as path from "path"

import * as vscode from "vscode"

import { getNonce } from "../../core/webview/getNonce"
import { getUri } from "../../core/webview/getUri"

/** Webview apps routable via data-boo-app (webview-ui/src/index.tsx). */
export type BooAppKey = "manuscript-viewer" | "desk"

/**
 * HTML shell for the manuscript viewer webview. Mirrors the shell in
 * ClineProvider.getHtmlContent/getHMRHtmlContent (same bundle, same CSP
 * approach) but mounts the manuscript viewer app via data-boo-app on #root —
 * webview-ui/src/index.tsx routes on that attribute.
 */
export function getManuscriptHtml(
	webview: vscode.Webview,
	extensionUri: vscode.Uri,
	extensionMode: vscode.ExtensionMode,
): string {
	return getBooAppHtml(webview, extensionUri, extensionMode, "manuscript-viewer", "Manuscript")
}

/** Same shell, parameterized on which app the bundle should mount. */
export function getBooAppHtml(
	webview: vscode.Webview,
	extensionUri: vscode.Uri,
	extensionMode: vscode.ExtensionMode,
	appKey: BooAppKey,
	title: string,
): string {
	if (extensionMode === vscode.ExtensionMode.Development) {
		const hmrHtml = getHMRBooAppHtml(webview, extensionUri, appKey, title)
		if (hmrHtml) {
			return hmrHtml
		}
	}

	const stylesUri = getUri(webview, extensionUri, ["webview-ui", "build", "assets", "index.css"])
	const scriptUri = getUri(webview, extensionUri, ["webview-ui", "build", "assets", "index.js"])
	const codiconsUri = getUri(webview, extensionUri, ["assets", "codicons", "codicon.css"])
	const nonce = getNonce()

	return /*html*/ `
		<!DOCTYPE html>
		<html lang="en">
			<head>
				<meta charset="utf-8">
				<meta name="viewport" content="width=device-width,initial-scale=1,shrink-to-fit=no">
				<meta http-equiv="Content-Security-Policy" content="default-src 'none'; font-src ${webview.cspSource} data:; style-src ${webview.cspSource} 'unsafe-inline'; img-src ${webview.cspSource} data:; script-src ${webview.cspSource} 'wasm-unsafe-eval' 'nonce-${nonce}' 'strict-dynamic'; connect-src ${webview.cspSource};">
				<link rel="stylesheet" type="text/css" href="${stylesUri}">
				<link href="${codiconsUri}" rel="stylesheet" />
				<title>${title}</title>
			</head>
			<body>
				<noscript>You need to enable JavaScript to run this app.</noscript>
				<div id="root" data-boo-app="${appKey}"></div>
				<script nonce="${nonce}" type="module" src="${scriptUri}"></script>
			</body>
		</html>
	`
}

/** Dev-server variant; returns undefined when the Vite dev server isn't running. */
function getHMRBooAppHtml(
	webview: vscode.Webview,
	extensionUri: vscode.Uri,
	appKey: BooAppKey,
	title: string,
): string | undefined {
	let localPort: string | undefined
	try {
		const portFilePath = path.resolve(__dirname, "../../.vite-port")
		if (fs.existsSync(portFilePath)) {
			localPort = fs.readFileSync(portFilePath, "utf8").trim()
		}
	} catch {
		// Fall through to production HTML.
	}

	if (!localPort) {
		return undefined
	}

	const localServerUrl = `localhost:${localPort}`
	const codiconsUri = getUri(webview, extensionUri, ["assets", "codicons", "codicon.css"])
	const nonce = getNonce()

	const csp = [
		"default-src 'none'",
		`font-src ${webview.cspSource} data:`,
		`style-src ${webview.cspSource} 'unsafe-inline' http://${localServerUrl}`,
		`img-src ${webview.cspSource} data:`,
		`script-src 'unsafe-eval' ${webview.cspSource} http://${localServerUrl} 'nonce-${nonce}'`,
		`connect-src ${webview.cspSource} ws://${localServerUrl} http://${localServerUrl}`,
	]

	return /*html*/ `
		<!DOCTYPE html>
		<html lang="en">
			<head>
				<meta charset="utf-8">
				<meta name="viewport" content="width=device-width,initial-scale=1,shrink-to-fit=no">
				<meta http-equiv="Content-Security-Policy" content="${csp.join("; ")}">
				<link href="${codiconsUri}" rel="stylesheet" />
				<title>${title}</title>
			</head>
			<body>
				<div id="root" data-boo-app="${appKey}"></div>
				<script nonce="${nonce}" type="module">
					import RefreshRuntime from "http://${localServerUrl}/@react-refresh"
					RefreshRuntime.injectIntoGlobalHook(window)
					window.$RefreshReg$ = () => {}
					window.$RefreshSig$ = () => (type) => type
					window.__vite_plugin_react_preamble_installed__ = true
				</script>
				<script type="module" src="http://${localServerUrl}/src/index.tsx"></script>
			</body>
		</html>
	`
}
