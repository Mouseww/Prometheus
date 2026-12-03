import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ImageContent } from "@bambao/protocol";
import { defineMessages, useT } from "../lib/i18n.ts";
import { imageSrc } from "../lib/images.ts";

const M = defineMessages({
	zh: { image: "图片", close: "关闭", enlarge: "点击放大" },
	en: { image: "Image", close: "Close", enlarge: "Click to enlarge" },
});

function Lightbox({ image, onClose }: { image: ImageContent; onClose: () => void }) {
	const t = useT(M);
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== "Escape") return;
			// Only this layer closes; a Modal underneath listens for Escape too.
			e.stopImmediatePropagation();
			onClose();
		};
		window.addEventListener("keydown", onKey, true);
		return () => window.removeEventListener("keydown", onKey, true);
	}, [onClose]);
	return createPortal(
		<div role="dialog" aria-modal aria-label={t("image")} className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-3 pt-14 backdrop-blur-sm md:p-6" onClick={onClose}>
			<img src={imageSrc(image)} alt="" className="max-h-full max-w-full rounded-lg object-contain sheen" onClick={(e) => e.stopPropagation()} />
			<button type="button" onClick={onClose} className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-ink-900/80 text-ink-100 hover:bg-ink-800 md:top-4 md:right-4 md:size-9" aria-label={t("close")}>
				<X className="size-5" />
			</button>
		</div>,
		document.body,
	);
}

/** Thumbnails of images in a message or tool result; clicking one opens it full size. */
export function ImageStrip({ images, align = "start" }: { images: ImageContent[]; align?: "start" | "end" }) {
	const t = useT(M);
	const [open, setOpen] = useState<ImageContent | null>(null);
	if (!images.length) return null;
	const single = images.length === 1;
	return (
		<>
			<div className={align === "end" ? "flex flex-wrap justify-end gap-2" : "flex flex-wrap gap-2"}>
				{images.map((img, i) =>
					// A picture the server left out is on its way (the card fetches it when opened).
					img.omittedChars ? (
						<div key={i} role="status" aria-label={t("image")} className={single ? "h-40 w-64 max-w-full animate-pulse rounded-xl border border-ink-700 bg-ink-900" : "size-24 animate-pulse rounded-xl border border-ink-700 bg-ink-900 md:size-32"} />
					) : (
					<button
						key={i}
						type="button"
						onClick={() => setOpen(img)}
						title={t("enlarge")}
						className="overflow-hidden rounded-xl border border-ink-700 bg-ink-950 transition-colors hover:border-ink-500"
					>
						<img src={imageSrc(img)} alt={t("image")} loading="lazy" className={single ? "max-h-72 max-w-full object-contain" : "size-24 object-cover md:size-32"} />
					</button>
					),
				)}
			</div>
			{open && <Lightbox image={open} onClose={() => setOpen(null)} />}
		</>
	);
}
