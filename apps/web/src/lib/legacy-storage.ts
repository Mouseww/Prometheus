// Browser storage keys used to start with `prometheus.`; they start with `bambao.` now. Imported first in main.tsx, so every
// later module (preferences, remote server tokens, drafts) already finds the values under the new names. Values are moved,
// never overwritten: a key that exists under both names keeps the new one.
const OLD = "prometheus.";
const NEW = "bambao.";

export function moveLegacyKeys(store: Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">): number {
	const old: string[] = [];
	for (let i = 0; i < store.length; i++) {
		const key = store.key(i);
		if (key?.startsWith(OLD)) old.push(key);
	}
	for (const key of old) {
		const next = NEW + key.slice(OLD.length);
		const value = store.getItem(key);
		if (value !== null && store.getItem(next) === null) store.setItem(next, value);
		store.removeItem(key);
	}
	return old.length;
}

try {
	moveLegacyKeys(localStorage);
	moveLegacyKeys(sessionStorage);
} catch {
	// Storage can be blocked (private mode, embedded views): there is nothing to move then.
}
