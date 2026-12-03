import { type ComponentType, type LazyExoticComponent, lazy } from "react";

/** A page or dialog kept out of the first bundle, with a way to fetch its code ahead of the first visit. */
export interface LazyView<P extends object> {
	Component: LazyExoticComponent<ComponentType<P>>;
	/** Starts loading the code; safe to call any number of times. */
	preload: () => Promise<unknown>;
}

const RELOAD_KEY = "bambao.chunkReload";
/** One reload per this long at most, so a chunk that is really gone cannot put the page in a reload loop. */
const RELOAD_GUARD_MS = 60_000;

/**
 * After the server is updated, a page that stayed open asks for chunk names that no longer exist. A fresh page has the
 * new names, so reloading once is the fix; without it the view would stay blank.
 */
function reloadOnce(err: unknown): never {
	const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
	if (Date.now() - last > RELOAD_GUARD_MS) {
		sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
		location.reload();
	}
	throw err;
}

const views: LazyView<object>[] = [];

export function lazyView<P extends object>(load: () => Promise<ComponentType<P>>): LazyView<P> {
	let pending: Promise<{ default: ComponentType<P> }> | undefined;
	const preload = (): Promise<{ default: ComponentType<P> }> => {
		pending ??= load()
			// A dropped connection is worth one more try.
			.catch(() => load())
			.then((component) => ({ default: component }))
			.catch((err: unknown) => {
				// Forget the failure so the next attempt fetches again.
				pending = undefined;
				throw err;
			});
		return pending;
	};
	// Only a visit that cannot get its code reloads the page; a failed background preload just leaves it for later.
	const view: LazyView<P> = { Component: lazy(() => preload().catch(reloadOnce)), preload };
	views.push(view as unknown as LazyView<object>);
	return view;
}

/**
 * Fetches every lazy view while the app is idle, so the first visit to one opens at once. Called after start-up, when
 * the chat is already on screen; failures are left for the visit itself to report.
 */
export function preloadViewsWhenIdle(): void {
	const run = () => {
		for (const v of views) void v.preload().catch(() => undefined);
	};
	if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 5000 });
	else setTimeout(run, 2000);
}
