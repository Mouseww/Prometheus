import type { GitChangedFile, GitDiff, WorktreeStatus } from "@bambao/protocol";
import { create } from "zustand";

type LoadDiff = (path: string) => Promise<GitDiff | undefined>;

const noDiff: LoadDiff = async () => undefined;

/**
 * Files the open chat changed, as the composer's change strip last read them from git, and how to load one file's diff.
 * The strip owns the git calls; the session panel and the changes tab only read this, so they never disagree and git is
 * asked once.
 */
export const useChangedFiles = create<{ files: GitChangedFile[]; loadDiff: LoadDiff }>(() => ({ files: [], loadDiff: noDiff }));

export function publishChangedFiles(files: GitChangedFile[], loadDiff?: LoadDiff): void {
	useChangedFiles.setState({ files, loadDiff: loadDiff ?? noDiff });
}

/** Show the chat's changes, optionally on one file. The change strip listens; the title bar and session panel ask. */
export function requestReview(initial?: string): void {
	window.dispatchEvent(new CustomEvent("prom:review", { detail: initial ? { initial } : undefined }));
}

/** The open worktree chat's merge state and how to re-read it; null for a chat that edits the project folder directly. */
export interface WorktreeLive {
	status: WorktreeStatus;
	refresh: () => Promise<void> | void;
}

export const useWorktreeLive = create<{ live: WorktreeLive | null }>(() => ({ live: null }));

export function publishWorktree(live: WorktreeLive | null): void {
	useWorktreeLive.setState({ live });
}
