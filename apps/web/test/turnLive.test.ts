import { describe, expect, it } from "vitest";
import { assistantTurnLive, ponderingGate, showsPondering, showsThinkingStatus, turnPresentation } from "../src/lib/turnLive.ts";

describe("assistantTurnLive", () => {
	it("does not treat the previous reply as live the moment a new prompt is sent", () => {
		// agent_start arrives while the last transcript item is still the previous assistant.
		expect(
			assistantTurnLive({
				streaming: true,
				pending: true,
				lastInGroup: 3,
				lastIndex: 3,
				lastNonResult: 3,
				stopReason: "stop",
			}),
		).toBe(false);
	});

	it("keeps a finished last reply folded even if streaming started without a pending bubble", () => {
		expect(
			assistantTurnLive({
				streaming: true,
				pending: false,
				lastInGroup: 3,
				lastIndex: 3,
				lastNonResult: 3,
				stopReason: "stop",
			}),
		).toBe(false);
	});

	it("keeps a finished turn folded while idle", () => {
		expect(
			assistantTurnLive({
				streaming: false,
				pending: false,
				lastInGroup: 3,
				lastIndex: 3,
				lastNonResult: 3,
				stopReason: "stop",
			}),
		).toBe(false);
	});

	it("marks the new assistant reply as live once it is in the transcript", () => {
		expect(
			assistantTurnLive({
				streaming: true,
				pending: false,
				lastInGroup: 5,
				lastIndex: 5,
				lastNonResult: 5,
				stopReason: "pending",
			}),
		).toBe(true);
	});

	it("does not reopen a previous turn that ended on a tool result when a new prompt is sent", () => {
		expect(
			assistantTurnLive({
				streaming: true,
				pending: true,
				lastInGroup: 4,
				lastIndex: 5,
				lastNonResult: 4,
				stopReason: "toolUse",
			}),
		).toBe(false);
	});

	it("stays live between a tool result and the next model call of the same turn", () => {
		expect(
			assistantTurnLive({
				streaming: true,
				pending: false,
				lastInGroup: 4,
				lastIndex: 5,
				lastNonResult: 4,
				stopReason: "toolUse",
			}),
		).toBe(true);
	});

	it("stays live while the last assistant message is still using a tool", () => {
		expect(
			assistantTurnLive({
				streaming: true,
				pending: false,
				lastInGroup: 4,
				lastIndex: 4,
				lastNonResult: 4,
				stopReason: "toolUse",
			}),
		).toBe(true);
	});

	it("leaves earlier turns folded while a later one is streaming", () => {
		expect(
			assistantTurnLive({
				streaming: true,
				pending: false,
				lastInGroup: 1,
				lastIndex: 5,
				lastNonResult: 5,
				stopReason: "stop",
			}),
		).toBe(false);
	});
});

describe("turnPresentation", () => {
	it("folds a single reply that ends with a tool call after some text", () => {
		const view = turnPresentation(
			[{ stopReason: "toolUse", content: [{ type: "text", text: "Let me read it." }, { type: "toolCall" }] }],
			false,
		);
		expect(view.fold).toBe(true);
		expect(view.finalMessage).toBe(0);
		expect(view.finalAt).toBe(0);
		expect(view.steps).toBe(1);
	});

	it("folds a finished turn that ends on a tool call, as history pages often do", () => {
		const view = turnPresentation(
			[
				{ stopReason: "toolUse", content: [{ type: "text", text: "Looking." }, { type: "toolCall" }] },
				{ stopReason: "stop", content: [{ type: "toolCall" }] },
			],
			false,
		);
		expect(view.fold).toBe(true);
		expect(view.finalMessage).toBe(0);
		expect(view.finalAt).toBe(0);
		expect(view.steps).toBe(2);
	});

	it("keeps the last text of a multi-round reply as the visible answer", () => {
		const view = turnPresentation(
			[
				{ stopReason: "toolUse", content: [{ type: "thinking", thinking: "hmm" }, { type: "toolCall" }] },
				{ stopReason: "stop", content: [{ type: "text", text: "Done." }] },
			],
			false,
		);
		expect(view.fold).toBe(true);
		expect(view.finalMessage).toBe(1);
		expect(view.finalAt).toBe(0);
	});

	it("does not fold a live turn", () => {
		expect(turnPresentation([{ stopReason: "pending", content: [{ type: "toolCall" }] }], true).fold).toBe(false);
	});

	it("does not fold a reply that is only the closing answer", () => {
		expect(turnPresentation([{ stopReason: "stop", content: [{ type: "text", text: "Hi." }] }], false).fold).toBe(false);
	});

	it("leaves a failed turn open so the error stays visible", () => {
		expect(
			turnPresentation(
				[
					{ stopReason: "toolUse", content: [{ type: "toolCall" }] },
					{ stopReason: "error", content: [] },
				],
				false,
			).fold,
		).toBe(false);
	});
});

describe("turnPresentation without thinking", () => {
	it("does not count thinking as a step when the calm view hides it", () => {
		const group = [{ stopReason: "stop", content: [{ type: "thinking", thinking: "hmm" }, { type: "text", text: "answer" }] }];
		expect(turnPresentation(group, false).steps).toBe(1);
		expect(turnPresentation(group, false, false)).toMatchObject({ steps: 0, fold: false });
	});
});

describe("showsPondering", () => {
	const thinking = { type: "thinking", thinking: "planning" };
	it("shows before anything arrives", () => {
		expect(showsPondering([], true, false)).toBe(true);
	});
	it("shows while the calm view hides the thinking", () => {
		expect(showsPondering([thinking], true, false)).toBe(true);
		expect(showsPondering([{ type: "toolCall" }, thinking], true, false)).toBe(true);
	});
	it("leaves it to the thinking block in the detailed view, unless that block is still empty", () => {
		expect(showsPondering([thinking], true, true)).toBe(false);
		expect(showsPondering([{ type: "thinking", thinking: "" }], true, true)).toBe(true);
	});
	it("hides once text or a tool call is the latest thing, and on finished replies", () => {
		expect(showsPondering([thinking, { type: "text", text: "hi" }], true, false)).toBe(false);
		expect(showsPondering([thinking, { type: "toolCall" }], true, false)).toBe(false);
		expect(showsPondering([thinking], false, false)).toBe(false);
	});
});

describe("showsThinkingStatus", () => {
	const thinking = { type: "thinking", thinking: "planning" };
	it("is on while the status line or a streaming thinking block says the reply is thinking", () => {
		expect(showsThinkingStatus([], true)).toBe(true);
		expect(showsThinkingStatus([{ type: "toolCall" }, thinking], true)).toBe(true);
		expect(showsThinkingStatus([{ type: "toolCall" }, { type: "thinking", thinking: "" }], true)).toBe(true);
	});
	it("is off once text or a tool call is the latest thing, and on finished replies", () => {
		expect(showsThinkingStatus([thinking, { type: "toolCall" }], true)).toBe(false);
		expect(showsThinkingStatus([thinking, { type: "text", text: "hi" }], true)).toBe(false);
		expect(showsThinkingStatus([thinking], false)).toBe(false);
	});
});

describe("ponderingGate", () => {
	it("shows the line between tool rounds after a short wait and hides it a moment late", () => {
		expect(ponderingGate(true, true, false)).toEqual({ show: true, delay: 350 });
		expect(ponderingGate(false, true, false)).toEqual({ show: false, delay: 500 });
	});
	it("hides it at once while another thinking status is on screen, so two never show together", () => {
		expect(ponderingGate(true, true, true)).toEqual({ show: false, delay: 0 });
		expect(ponderingGate(false, true, true)).toEqual({ show: false, delay: 0 });
	});
	it("hides it at once when the turn is no longer live (a new prompt shows its own line)", () => {
		expect(ponderingGate(false, false, false)).toEqual({ show: false, delay: 0 });
	});
});
