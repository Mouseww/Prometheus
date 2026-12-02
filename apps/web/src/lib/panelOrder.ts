/** The session panel's sections and their order. Pure, so the ordering rules can be tested without a DOM. */

export const SECTION_IDS = ["progress", "outputs", "context", "environment", "connectors"] as const;
export type SectionId = (typeof SECTION_IDS)[number];

/** Environment first, since that is where the branch is managed; then from what is moving now to what stays in the background. The user may drag them into any other order. */
export const DEFAULT_ORDER: readonly SectionId[] = ["environment", "progress", "outputs", "context", "connectors"];
/** Sections folded until the user opens them: the ones that rarely change during a chat. */
export const FOLDED_BY_DEFAULT: ReadonlySet<SectionId> = new Set(["connectors"]);

const isSectionId = (v: string): v is SectionId => (SECTION_IDS as readonly string[]).includes(v);

/** The saved order, with unknown ids dropped and sections added since it was saved put back at their default place. */
export function resolveOrder(saved: readonly string[]): SectionId[] {
	const known = saved.filter(isSectionId).filter((id, i, all) => all.indexOf(id) === i);
	return DEFAULT_ORDER.reduce<SectionId[]>((acc, id) => {
		if (acc.includes(id)) return acc;
		const at = DEFAULT_ORDER.indexOf(id);
		const next = DEFAULT_ORDER.slice(at + 1).find((n) => acc.includes(n));
		const pos = next ? acc.indexOf(next) : acc.length;
		return [...acc.slice(0, pos), id, ...acc.slice(pos)];
	}, known);
}

export const isDefaultOrder = (order: readonly SectionId[]) => order.join() === DEFAULT_ORDER.join();

/** `order` with `id` moved next to `target`, before or after it. */
export function moveSection(order: readonly SectionId[], id: SectionId, target: SectionId, after: boolean): SectionId[] {
	if (id === target) return [...order];
	const rest = order.filter((x) => x !== id);
	const at = rest.indexOf(target) + (after ? 1 : 0);
	return [...rest.slice(0, at), id, ...rest.slice(at)];
}
