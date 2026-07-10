import * as fs from "fs/promises"
import * as path from "path"

import { safeWriteJson } from "../../utils/safeWriteJson"

import {
	ANNOTATIONS_FILENAME,
	type Annotation,
	type AnnotationFile,
	annotationFileSchema,
	emptyAnnotationFile,
} from "./schema"

/**
 * Derive the sidecar annotations path for a manuscript file
 * (components/<name>/main.md -> components/<name>/annotations.json).
 */
export function getAnnotationsPathForManuscript(mainMdPath: string): string {
	return path.join(path.dirname(mainMdPath), ANNOTATIONS_FILENAME)
}

/**
 * Reads and writes the annotations.json sidecar next to a component's main.md.
 * All writes go through safeWriteJson (atomic, locked, creates parent dirs).
 */
export class AnnotationStore {
	constructor(private readonly sidecarPath: string) {}

	get filePath(): string {
		return this.sidecarPath
	}

	/**
	 * Missing file -> empty; unparseable or schema-invalid file -> empty with a
	 * console warning (never throws — a corrupt sidecar must not break the viewer;
	 * the next save overwrites it).
	 */
	async load(): Promise<AnnotationFile> {
		let raw: string
		try {
			raw = await fs.readFile(this.sidecarPath, "utf8")
		} catch (error: any) {
			if (error?.code === "ENOENT") {
				return emptyAnnotationFile()
			}
			console.warn(`[AnnotationStore] Failed to read ${this.sidecarPath}:`, error)
			return emptyAnnotationFile()
		}

		try {
			return annotationFileSchema.parse(JSON.parse(raw))
		} catch (error) {
			console.warn(`[AnnotationStore] Invalid annotations file ${this.sidecarPath}, treating as empty:`, error)
			return emptyAnnotationFile()
		}
	}

	async save(file: AnnotationFile): Promise<void> {
		await safeWriteJson(this.sidecarPath, file)
	}

	/** Insert or replace by id, then persist. Returns the saved file. */
	async upsert(annotation: Annotation): Promise<AnnotationFile> {
		const file = await this.load()
		const index = file.annotations.findIndex((a) => a.id === annotation.id)
		if (index === -1) {
			file.annotations.push(annotation)
		} else {
			file.annotations[index] = annotation
		}
		await this.save(file)
		return file
	}

	async delete(id: string): Promise<AnnotationFile> {
		const file = await this.load()
		file.annotations = file.annotations.filter((a) => a.id !== id)
		await this.save(file)
		return file
	}

	/** Mark the given annotations as consumed by a revise task. */
	async markSent(ids: string[], taskId: string): Promise<AnnotationFile> {
		const idSet = new Set(ids)
		const file = await this.load()
		const now = new Date().toISOString()
		file.annotations = file.annotations.map((a) =>
			idSet.has(a.id) ? { ...a, status: "sent" as const, sentTaskId: taskId, updatedAt: now } : a,
		)
		await this.save(file)
		return file
	}

	/** Remove all annotations with status "sent" (the "Clear sent" action). */
	async clearSent(): Promise<AnnotationFile> {
		const file = await this.load()
		file.annotations = file.annotations.filter((a) => a.status !== "sent")
		await this.save(file)
		return file
	}
}
