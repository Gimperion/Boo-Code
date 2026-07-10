// npx vitest run __tests__/provider-delegation.spec.ts

import { describe, it, expect, vi } from "vitest"
import { RooCodeEventName } from "@roo-code/types"
import { ClineProvider } from "../core/webview/ClineProvider"

describe("ClineProvider.delegateParentAndOpenChild()", () => {
	it("persists parent delegation metadata and emits TaskDelegated", async () => {
		const providerEmit = vi.fn()
		const parentTask = { taskId: "parent-1", emit: vi.fn() } as any

		const childStart = vi.fn()
		const updateTaskHistory = vi.fn()
		const removeClineFromStack = vi.fn().mockResolvedValue(undefined)
		const createTask = vi.fn().mockResolvedValue({ taskId: "child-1", start: childStart })
		const handleModeSwitch = vi.fn().mockResolvedValue(undefined)
		const getTaskWithId = vi.fn().mockImplementation(async (id: string) => {
			if (id === "parent-1") {
				return {
					historyItem: {
						id: "parent-1",
						task: "Parent",
						tokensIn: 0,
						tokensOut: 0,
						totalCost: 0,
						childIds: [],
					},
				}
			}
			// child-1
			return {
				historyItem: {
					id: "child-1",
					task: "Do something",
					tokensIn: 0,
					tokensOut: 0,
					totalCost: 0,
				},
			}
		})

		const provider = {
			emit: providerEmit,
			getCurrentTask: vi.fn(() => parentTask),
			removeClineFromStack,
			createTask,
			getTaskWithId,
			updateTaskHistory,
			handleModeSwitch,
			applyModeModelOverride: (ClineProvider.prototype as any).applyModeModelOverride,
			log: vi.fn(),
		} as unknown as ClineProvider

		const params = {
			parentTaskId: "parent-1",
			message: "Do something",
			initialTodos: [],
			mode: "draft",
		}

		const child = await (ClineProvider.prototype as any).delegateParentAndOpenChild.call(provider, params)

		expect(child.taskId).toBe("child-1")

		// Invariant: parent closed before child creation
		expect(removeClineFromStack).toHaveBeenCalledTimes(1)
		// Child task is created with startTask: false and initialStatus: "active"
		expect(createTask).toHaveBeenCalledWith("Do something", undefined, parentTask, {
			initialTodos: [],
			initialStatus: "active",
			startTask: false,
		})

		// Metadata persistence - parent gets "delegated" status (child status is set at creation via initialStatus)
		expect(updateTaskHistory).toHaveBeenCalledTimes(1)

		// Parent set to "delegated"
		const parentSaved = updateTaskHistory.mock.calls[0][0]
		expect(parentSaved).toEqual(
			expect.objectContaining({
				id: "parent-1",
				status: "delegated",
				delegatedToId: "child-1",
				awaitingChildId: "child-1",
				childIds: expect.arrayContaining(["child-1"]),
			}),
		)

		// child.start() must be called AFTER parent metadata is persisted
		expect(childStart).toHaveBeenCalledTimes(1)

		// Event emission (provider-level)
		expect(providerEmit).toHaveBeenCalledWith(RooCodeEventName.TaskDelegated, "parent-1", "child-1")

		// Mode switch
		expect(handleModeSwitch).toHaveBeenCalledWith("draft")
	})

	it("calls child.start() only after parent metadata is persisted (no race condition)", async () => {
		const callOrder: string[] = []

		const parentTask = { taskId: "parent-1", emit: vi.fn() } as any
		const childStart = vi.fn(() => callOrder.push("child.start"))

		const updateTaskHistory = vi.fn(async () => {
			callOrder.push("updateTaskHistory")
		})
		const removeClineFromStack = vi.fn().mockResolvedValue(undefined)
		const createTask = vi.fn(async () => {
			callOrder.push("createTask")
			return { taskId: "child-1", start: childStart }
		})
		const handleModeSwitch = vi.fn().mockResolvedValue(undefined)
		const getTaskWithId = vi.fn().mockResolvedValue({
			historyItem: {
				id: "parent-1",
				task: "Parent",
				tokensIn: 0,
				tokensOut: 0,
				totalCost: 0,
				childIds: [],
			},
		})

		const provider = {
			emit: vi.fn(),
			getCurrentTask: vi.fn(() => parentTask),
			removeClineFromStack,
			createTask,
			getTaskWithId,
			updateTaskHistory,
			handleModeSwitch,
			applyModeModelOverride: (ClineProvider.prototype as any).applyModeModelOverride,
			log: vi.fn(),
		} as unknown as ClineProvider

		await (ClineProvider.prototype as any).delegateParentAndOpenChild.call(provider, {
			parentTaskId: "parent-1",
			message: "Do something",
			initialTodos: [],
			mode: "draft",
		})

		// Verify ordering: createTask → updateTaskHistory → child.start
		expect(callOrder).toEqual(["createTask", "updateTaskHistory", "child.start"])
	})

	describe("model override from the target mode's `model` field", () => {
		const makeProvider = (overrides: {
			model?: string | null
			profiles?: { id: string; name: string }[]
			activateProviderProfile?: ReturnType<typeof vi.fn>
		}) => {
			const parentTask = { taskId: "parent-1", emit: vi.fn() } as any
			const activateProviderProfile = overrides.activateProviderProfile ?? vi.fn().mockResolvedValue(undefined)

			const provider = {
				emit: vi.fn(),
				getCurrentTask: vi.fn(() => parentTask),
				removeClineFromStack: vi.fn().mockResolvedValue(undefined),
				createTask: vi.fn().mockResolvedValue({ taskId: "child-1", start: vi.fn() }),
				getTaskWithId: vi.fn().mockResolvedValue({
					historyItem: { id: "parent-1", task: "Parent", tokensIn: 0, tokensOut: 0, totalCost: 0 },
				}),
				updateTaskHistory: vi.fn(),
				handleModeSwitch: vi.fn().mockResolvedValue(undefined),
				customModesManager: {
					getCustomModes: vi.fn().mockResolvedValue([
						{
							slug: "draft",
							name: "✍️ Draft",
							roleDefinition: "role",
							groups: ["read", "edit"],
							model: overrides.model,
						},
					]),
				},
				providerSettingsManager: {
					listConfig: vi.fn().mockResolvedValue(overrides.profiles ?? []),
				},
				activateProviderProfile,
				applyModeModelOverride: (ClineProvider.prototype as any).applyModeModelOverride,
				log: vi.fn(),
			} as unknown as ClineProvider

			return { provider, activateProviderProfile }
		}

		const delegate = (provider: ClineProvider) =>
			(ClineProvider.prototype as any).delegateParentAndOpenChild.call(provider, {
				parentTaskId: "parent-1",
				message: "Do something",
				initialTodos: [],
				mode: "draft",
			})

		it("activates the configured profile without pinning it to the mode", async () => {
			const { provider, activateProviderProfile } = makeProvider({
				model: "Fast Drafter",
				profiles: [{ id: "p1", name: "Fast Drafter" }],
			})

			await delegate(provider)

			expect(activateProviderProfile).toHaveBeenCalledWith({ name: "Fast Drafter" }, { persistModeConfig: false })
		})

		it("inherits the dispatching agent's profile when model is blank", async () => {
			const { provider, activateProviderProfile } = makeProvider({
				model: "   ",
				profiles: [{ id: "p1", name: "Fast Drafter" }],
			})

			await delegate(provider)

			expect(activateProviderProfile).not.toHaveBeenCalled()
		})

		it("inherits the dispatching agent's profile when model is null (blank YAML key)", async () => {
			const { provider, activateProviderProfile } = makeProvider({
				model: null,
				profiles: [{ id: "p1", name: "Fast Drafter" }],
			})

			await delegate(provider)

			expect(activateProviderProfile).not.toHaveBeenCalled()
		})

		it("continues with the inherited profile when the configured profile does not exist", async () => {
			const { provider, activateProviderProfile } = makeProvider({
				model: "Ghost Profile",
				profiles: [{ id: "p1", name: "Fast Drafter" }],
			})

			const child = await delegate(provider)

			expect(activateProviderProfile).not.toHaveBeenCalled()
			expect(child.taskId).toBe("child-1")
		})

		it("still creates the child when profile activation fails", async () => {
			const { provider } = makeProvider({
				model: "Fast Drafter",
				profiles: [{ id: "p1", name: "Fast Drafter" }],
				activateProviderProfile: vi.fn().mockRejectedValue(new Error("boom")),
			})

			const child = await delegate(provider)

			expect(child.taskId).toBe("child-1")
		})
	})
})
