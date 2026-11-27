// "Import snapshot": pick a .psnap file someone sent, and continue it here as a new chat. The file is read in the browser
// and handed to the server whole; nothing stays connected to the person who made it.
import { FileUp, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { defineMessages, useT } from "../../lib/i18n.ts";
import { call, openSession, toast } from "../../lib/store.ts";
import { Button } from "../ui.tsx";

const M = defineMessages({
	zh: {
		import: "导入快照…",
		importing: "正在导入…",
		imported: "已导入，在新会话里继续",
		tooBig: "快照文件超过 {max} MB，无法导入",
	},
	en: {
		import: "Import snapshot…",
		importing: "Importing…",
		imported: "Imported; continue in the new chat",
		tooBig: "The snapshot file is over {max} MB and cannot be imported",
	},
});

/** One RPC frame is capped at 32 MB. */
export const MAX_SNAPSHOT_FILE_MB = 20;

export function SnapshotImport({ onDone }: { onDone: () => void }) {
	const t = useT(M);
	const input = useRef<HTMLInputElement>(null);
	const [busy, setBusy] = useState(false);

	const pick = async (file: File | undefined) => {
		if (!file) return;
		if (file.size > MAX_SNAPSHOT_FILE_MB * 1024 * 1024) return toast(t("tooBig", { max: MAX_SNAPSHOT_FILE_MB }), "error");
		setBusy(true);
		// The file holds the packed bundle as text (gzip, base64), exactly what the server wants.
		const data = (await file.text()).trim();
		const snap = await call((c) => c.rpc("snapshot.import", { data }));
		setBusy(false);
		if (input.current) input.current.value = "";
		if (snap) {
			toast(t("imported"));
			onDone();
			void openSession(snap.id);
		}
	};

	return (
		<>
			<input ref={input} type="file" accept=".psnap" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
			<Button variant="outline" disabled={busy} onClick={() => input.current?.click()}>
				{busy ? <LoaderCircle className="size-4 animate-spin" /> : <FileUp className="size-4" />} {busy ? t("importing") : t("import")}
			</Button>
		</>
	);
}
