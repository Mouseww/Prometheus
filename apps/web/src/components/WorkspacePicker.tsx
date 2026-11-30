import clsx from "clsx";
import { Check, FolderPlus } from "lucide-react";
import { useMemo } from "react";
import { defineMessages, useT } from "../lib/i18n.ts";
import { spaceOf } from "../lib/spaces.ts";
import { chooseWorkspace, useStore } from "../lib/store.ts";

const M = defineMessages({
	zh: {
		add: "添加工作区…",
		none: "还没有工作区",
		offline: "连接已断开，恢复后才能选择工作区",
	},
	en: {
		add: "Add workspace…",
		none: "No workspaces yet",
		offline: "Disconnected; workspaces can be chosen once it is back",
	},
});

/**
 * The work-space projects as a plain list, for the run settings popover on the new-chat page. The last entry asks
 * the caller to open the folder browser, which must live outside the popover (it is a portal, so a click inside it
 * would count as "outside" and close the popover).
 */
export function WorkspaceList({ onPicked, onAdd }: { onPicked: () => void; onAdd: () => void }) {
	const t = useT(M);
	const all = useStore((s) => s.workspaces);
	const home = useStore((s) => s.assistant?.home ?? null);
	// The assistant's home is the personal space, not a project to pick.
	const workspaces = useMemo(() => all.filter((w) => spaceOf(w.path, home) === "work"), [all, home]);
	// A folder picked for a chat that is made on the first message counts as current too.
	const currentId = useStore((s) => (s.session ? s.session.workspaceId : s.workspaces.find((w) => !!s.draftWorkspace && w.path === s.draftWorkspace)?.id));
	const online = useStore((s) => s.conn === "open");

	if (!online) return <div className="px-3.5 py-2 text-xs text-ink-500">{t("offline")}</div>;
	return (
		<div>
			<div className="max-h-[min(10rem,30dvh)] overflow-y-auto px-1.5">
				{workspaces.length === 0 && <div className="px-2 py-3 text-center text-sm text-ink-500">{t("none")}</div>}
				{workspaces.map((w) => {
					const on = w.id === currentId;
					return (
						<button
							key={w.id}
							type="button"
							title={w.path}
							onClick={() => {
								onPicked();
								if (!on) void chooseWorkspace(w.path);
							}}
							className={clsx("flex min-h-8 w-full items-center gap-2 rounded-lg px-2 py-1 text-left", on ? "bg-ink-800 text-ink-100" : "text-ink-200 hover:bg-ink-800")}
						>
							<span className="min-w-0 flex-1 truncate text-sm">{w.name}</span>
							{on && <Check className="size-3.5 shrink-0" />}
						</button>
					);
				})}
			</div>
			<div className="px-1.5">
				<button type="button" onClick={onAdd} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-ink-400 hover:bg-ink-800 hover:text-ink-100">
					<FolderPlus className="size-3.5" /> {t("add")}
				</button>
			</div>
		</div>
	);
}
