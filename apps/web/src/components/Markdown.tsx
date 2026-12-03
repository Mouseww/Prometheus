import { Check, Copy } from "lucide-react";
import { isValidElement, memo, useDeferredValue, useState, type ReactNode } from "react";
import { copyToClipboard } from "../lib/clipboard.ts";
import { toast } from "../lib/store.ts";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";
import { fileLinkPath, looksLikeFilePath } from "../lib/download.ts";
import { FileLink, PathCode } from "./FileDownloadButton.tsx";

function textOf(node: ReactNode): string {
	if (node == null || typeof node === "boolean") return "";
	if (typeof node === "string" || typeof node === "number") return String(node);
	if (Array.isArray(node)) return node.map(textOf).join("");
	if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
	return "";
}

function CodeBlock({ children, ...rest }: React.ComponentPropsWithoutRef<"pre"> & { node?: unknown }) {
	const [done, setDone] = useState(false);
	const { node: _node, ...pre } = rest;
	const copy = async () => {
		try {
			await copyToClipboard(textOf(children).replace(/\n$/, ""));
			setDone(true);
			setTimeout(() => setDone(false), 1500);
		} catch (err) {
			toast(err instanceof Error ? err.message : String(err), "error");
		}
	};
	return (
		<div className="group/code relative min-w-0 max-w-full">
			<button type="button" onClick={() => void copy()} title="Copy" aria-label="Copy" className="absolute top-2 right-2 z-10 grid size-7 place-items-center rounded-md bg-ink-800/80 text-ink-300 hover:text-ink-100">
				{done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
			</button>
			<pre {...pre}>{children}</pre>
		</div>
	);
}

/** Inline code naming a file gets a download button once the server confirms the file is there; blocks and other code stay as they are. */
const components = {
	pre: CodeBlock,
	// A link to a file on the server downloads it; web links stay links (opened outside the app by links.ts).
	a({ href, children, node: _node, ...rest }: React.ComponentPropsWithoutRef<"a"> & { node?: unknown }) {
		const path = fileLinkPath(href);
		if (path) return <FileLink path={path}>{children}</FileLink>;
		return (
			<a href={href} {...rest}>
				{children}
			</a>
		);
	},
	code({ className, children, node: _node, ...rest }: React.ComponentPropsWithoutRef<"code"> & { node?: unknown }) {
		const text = typeof children === "string" ? children : "";
		if (!className && text && !/[\r\n]/.test(text) && looksLikeFilePath(text)) return <PathCode path={text}>{children}</PathCode>;
		return (
			<code className={className} {...rest}>
				{children}
			</code>
		);
	},
};

/** The default filter drops `C:\...` and `file:` targets as unsafe schemes; file paths are kept so FileLink can download them. */
const urlTransform = (url: string): string => (fileLinkPath(url) ? url : defaultUrlTransform(url));

const remarkPlugins = [remarkGfm];
// Unlabeled code blocks get their language detected, so every code block is coloured.
const rehypeFinished = [[rehypeHighlight, { detect: true, ignoreMissing: true }]] as Parameters<typeof ReactMarkdown>[0]["rehypePlugins"];
// While a reply streams the text is parsed again on every frame; trying every language on a growing unlabeled block is
// the most expensive part of that, so detection waits until the reply is done (labeled blocks are coloured meanwhile).
const rehypeLive = [[rehypeHighlight, { detect: false, ignoreMissing: true }]] as Parameters<typeof ReactMarkdown>[0]["rehypePlugins"];

/**
 * `live`: the text is still being written. The parse then runs as a deferred render, so typing, scrolling and clicks are
 * never held up behind it; it simply catches up with the latest text a frame later.
 */
export const Markdown = memo(function Markdown({ text, live = false }: { text: string; live?: boolean }) {
	const deferred = useDeferredValue(text);
	return (
		<div className="prose-forge">
			<ReactMarkdown components={components} urlTransform={urlTransform} remarkPlugins={remarkPlugins} rehypePlugins={live ? rehypeLive : rehypeFinished}>
				{live ? deferred : text}
			</ReactMarkdown>
		</div>
	);
});
