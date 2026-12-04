import { ATTACHMENT_HEADER, goalTitle } from "@bambao/protocol";
import { AppError, encodeError, type ImageContent } from "@bambao/protocol";

export const MAX_IMAGES = 10;
/** Base64 characters per image (about 25 MB of bytes). */
export const MAX_IMAGE_CHARS = 34 * 1024 * 1024;
export const MAX_TOTAL_IMAGE_CHARS = 80 * 1024 * 1024;
const MIME = /^image\/(png|jpeg|gif|webp)$/;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** PI titles a chat by its first text; a chat that opened with only pictures would read "(no messages)". */
export function imageOnlyTitle(firstMessage: string, messageCount: number): string {
	return firstMessage === "(no messages)" && messageCount > 0 ? "i18n:imageOnlyTitle" : firstMessage;
}

/** PI auto-resize needs Photon WASM; a failed load drops every picture. Skip that pass without writing settings.json. */
export function skipPiImageAutoResize(settings: { getImageAutoResize: () => boolean }): void {
	settings.getImageAutoResize = () => false;
}

/** Reject what a provider would, before it is stored in the session and sent upstream. */
export function checkImages(images: readonly ImageContent[] | undefined): void {
	if (!images?.length) return;
	if (!Array.isArray(images)) throw new AppError("imagesInvalid");
	if (images.length > MAX_IMAGES) throw new AppError("imagesTooMany", { max: MAX_IMAGES });
	let total = 0;
	for (const img of images) {
		if (img?.type !== "image" || typeof img.data !== "string" || typeof img.mimeType !== "string") throw new AppError("imagesInvalid");
		if (!MIME.test(img.mimeType)) throw new AppError("imageType");
		if (img.data.length > MAX_IMAGE_CHARS) throw new AppError("imageTooLarge");
		if (!img.data || !BASE64.test(img.data)) throw new AppError("imageBadBase64");
		total += img.data.length;
	}
	if (total > MAX_TOTAL_IMAGE_CHARS) throw new AppError("imagesTotalTooLarge");
}

const CONTINUED = /^This session is being continued from a previous conversation/i;

/** Title for a conversation that starts from a carried-over summary: its stated request when the text reaches that far, else a generic label. */
export function continuedTitle(firstMessage: string): string | null {
	if (!CONTINUED.test(firstMessage.trimStart())) return null;
	const asked = /Primary Request and Intent:\s*(?:-\s*)?([^\n]{6,})/.exec(firstMessage);
	const line = asked?.[1]?.replace(/^[\s\-*]+/, "").trim();
	return line ? line.slice(0, 80) : "i18n:continuedTitle";
}

/** A conversation's title when its first message carried files: the words typed, else the first file's name, never the note about paths. */
export function titleWithoutNote(firstMessage: string): string {
	// A conversation continued from a compacted one opens with a generated summary; that is not a name.
	const continued = continuedTitle(firstMessage);
	if (continued !== null) return continued;
	// A conversation that began with /goal is named after its objective, not the instructions around it.
	const goal = goalTitle(firstMessage);
	if (goal !== null) return goal;
	let at = firstMessage.indexOf(ATTACHMENT_HEADER);
	if (at < 0) {
		// A first message cut short inside the header itself.
		const cut = firstMessage.lastIndexOf("\n\n") + 2;
		const tail = firstMessage.slice(cut > 1 ? cut : 0);
		if (tail.length < 8 || !ATTACHMENT_HEADER.startsWith(tail)) return firstMessage;
		at = cut > 1 ? cut : 0;
	}
	const typed = firstMessage.slice(0, at).trim();
	if (typed) return typed;
	const first = /^- (.*?) \(\d+ bytes\)/m.exec(firstMessage.slice(at));
	return first?.[1] ?? "file";
}

/** Longest side providers accept (Anthropic rejects the whole request above this). */
export const MAX_IMAGE_SIDE = 8000;

/** Width and height read from the file header, or null when the format is not recognised. Only the first bytes are decoded. */
export function imageSize(base64: string): { width: number; height: number } | null {
	const b = Buffer.from(base64.slice(0, 65536 * 4), "base64");
	if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
	if (b.length > 10 && b.toString("latin1", 0, 3) === "GIF") return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
	if (b.length > 30 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") {
		const kind = b.toString("latin1", 12, 16);
		if (kind === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
		if (kind === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
		if (kind === "VP8L") {
			const v = b.readUInt32LE(21);
			return { width: (v & 0x3fff) + 1, height: ((v >> 14) & 0x3fff) + 1 };
		}
		return null;
	}
	if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
		let i = 2;
		while (i + 9 < b.length) {
			if (b[i] !== 0xff) {
				i++;
				continue;
			}
			const marker = b[i + 1]!;
			if (marker === 0xff) {
				i++;
				continue;
			}
			if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
			if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) i += 2;
			else i += 2 + b.readUInt16BE(i + 2);
		}
	}
	return null;
}

/**
 * Swaps pictures with a side over the provider limit for a short note, in a copy of the messages (null when nothing
 * was over). PI's own auto-resize is off, so screenshots and files read by tools reach the provider as they are.
 */
export function withoutOversizedImages<T extends { role?: string; content?: unknown }>(messages: readonly T[]): T[] | null {
	let changed = false;
	const out = messages.map((m) => {
		if (!Array.isArray(m.content)) return m;
		let hit = false;
		const content = m.content.map((c: any) => {
			if (c?.type !== "image" || typeof c.data !== "string") return c;
			const size = imageSize(c.data);
			if (!size || (size.width <= MAX_IMAGE_SIDE && size.height <= MAX_IMAGE_SIDE)) return c;
			hit = true;
			return { type: "text", text: `[Image omitted: ${size.width}x${size.height} px is larger than the ${MAX_IMAGE_SIDE} px limit]` };
		});
		if (!hit) return m;
		changed = true;
		return { ...m, content };
	});
	return changed ? out : null;
}

/** PI extension: keeps oversized pictures out of every request, wherever they came from. */
export function oversizedImageGuard(pi: { on: (event: "context", handler: (event: { messages: any[] }) => unknown) => void }): void {
	pi.on("context", (event) => {
		const messages = withoutOversizedImages(event.messages);
		return messages ? { messages } : undefined;
	});
}
