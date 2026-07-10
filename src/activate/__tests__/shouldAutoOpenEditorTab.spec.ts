import { shouldAutoOpenEditorTab } from "../shouldAutoOpenEditorTab"

describe("shouldAutoOpenEditorTab", () => {
	it("opens only for defaultView=editor in a Boo workspace with no existing tab", () => {
		expect(shouldAutoOpenEditorTab("editor", "boo-workspace", false)).toBe(true)
	})

	it("stays closed for sidebar setting, non-Boo workspaces, or an existing tab", () => {
		expect(shouldAutoOpenEditorTab("sidebar", "boo-workspace", false)).toBe(false)
		expect(shouldAutoOpenEditorTab("editor", "non-workspace", false)).toBe(false)
		expect(shouldAutoOpenEditorTab("editor", "no-folder", false)).toBe(false)
		expect(shouldAutoOpenEditorTab("editor", "boo-workspace", true)).toBe(false)
		expect(shouldAutoOpenEditorTab(undefined, "boo-workspace", false)).toBe(false)
	})
})
