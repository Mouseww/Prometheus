import { describe, expect, it } from "vitest";
import { checkImages, imageOnlyTitle, MAX_IMAGES, skipPiImageAutoResize } from "../src/images.ts";

describe("imageOnlyTitle", () => {
	it("replaces PI's empty placeholder only for chats that have messages", () => {
		expect(imageOnlyTitle("(no messages)", 3)).toBe("i18n:imageOnlyTitle");
		expect(imageOnlyTitle("(no messages)", 0)).toBe("(no messages)");
		expect(imageOnlyTitle("hello", 3)).toBe("hello");
	});
});

const img = (over: Record<string, unknown> = {}) => ({ type: "image" as const, data: "QUJD", mimeType: "image/png", ...over });

describe("skipPiImageAutoResize", () => {
	it("turns auto-resize off on the settings object without calling the setter", () => {
		const settings = {
			getImageAutoResize: () => true,
			setImageAutoResize: (enabled: boolean) => {
				throw new Error(`must not persist autoResize=${enabled}`);
			},
		};
		skipPiImageAutoResize(settings);
		expect(settings.getImageAutoResize()).toBe(false);
	});
});

describe("checkImages", () => {
	it("accepts nothing, and well-formed images", () => {
		expect(() => checkImages(undefined)).not.toThrow();
		expect(() => checkImages([])).not.toThrow();
		expect(() => checkImages([img(), img({ mimeType: "image/jpeg" }), img({ data: "QUI=" })])).not.toThrow();
	});

	it("refuses other mime types, including SVG which can carry script", () => {
		for (const mimeType of ["image/svg+xml", "text/html", "application/pdf", "image/png; x=1"]) expect(() => checkImages([img({ mimeType })])).toThrow("imageType");
	});

	it("refuses data that is not base64, or empty", () => {
		expect(() => checkImages([img({ data: "not base64!" })])).toThrow("imageBadBase64");
		expect(() => checkImages([img({ data: "" })])).toThrow("imageBadBase64");
		expect(() => checkImages([img({ data: "data:image/png;base64,QUJD" })])).toThrow("imageBadBase64");
	});

	it("refuses too many images and malformed entries", () => {
		expect(() => checkImages(Array.from({ length: MAX_IMAGES + 1 }, () => img()))).toThrow("imagesTooMany");
		expect(() => checkImages([{ type: "text" } as never])).toThrow("imagesInvalid");
		expect(() => checkImages([null as never])).toThrow("imagesInvalid");
	});
});

import { formatAttachmentNote } from "@bambao/protocol";
import { titleWithoutNote } from "../src/images.ts";

describe("titleWithoutNote", () => {
	const note = formatAttachmentNote([{ name: "季度报告.xlsx", size: 10, path: "/tmp/p/a-季度报告.xlsx" }]);
	it("uses the typed words when there are some", () => {
		expect(titleWithoutNote(`汇总一下\n\n${note}`)).toBe("汇总一下");
	});
	it("falls back to the first file's name when only files were sent", () => {
		expect(titleWithoutNote(note)).toBe("季度报告.xlsx");
	});
	it("copes with a title cut in the middle of the note, and leaves ordinary titles alone", () => {
		expect(titleWithoutNote(note.slice(0, 80))).toBe("file");
		expect(titleWithoutNote("hello")).toBe("hello");
	});
});

describe("continuedTitle", () => {
	it("names a continued conversation after its request, or a generic label", async () => {
		const { continuedTitle, titleWithoutNote } = await import("../src/images.ts");
		const head = "This session is being continued from a previous conversation that ran out of context.\n\nSummary:\n1. Primary Request and Intent:\n   - Fix the sidebar rows";
		expect(continuedTitle(head)).toBe("Fix the sidebar rows");
		expect(titleWithoutNote("This session is being continued from a previous conversation that ran out of context.")).toBe("i18n:continuedTitle");
		expect(continuedTitle("hello")).toBeNull();
	});
});

describe("withoutOversizedImages", () => {
	const png = (w: number, h: number) => {
		const b = Buffer.alloc(33);
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
		b.writeUInt32BE(w, 16);
		b.writeUInt32BE(h, 20);
		return b.toString("base64");
	};
	it("replaces a picture over 8000 px and leaves others", async () => {
		const { withoutOversizedImages, imageSize } = await import("../src/images.ts");
		expect(imageSize(png(100, 9000))).toEqual({ width: 100, height: 9000 });
		const msgs = [{ role: "toolResult", content: [{ type: "image", data: png(100, 9000), mimeType: "image/png" }] }, { role: "user", content: [{ type: "image", data: png(100, 100), mimeType: "image/png" }] }];
		const out = withoutOversizedImages(msgs)!;
		expect((out[0]!.content as any)[0].type).toBe("text");
		expect(out[1]).toBe(msgs[1]);
		expect(withoutOversizedImages([msgs[1]!])).toBeNull();
	});
});
