import { afterEach, describe, expect, it, vi } from "vitest";

const noop = () => undefined;
vi.stubGlobal("window", { matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop }), addEventListener: noop, removeEventListener: noop, innerWidth: 1200 });
vi.stubGlobal("localStorage", { getItem: () => null, setItem: noop, removeItem: noop });
vi.stubGlobal("document", {
	documentElement: { classList: { add: noop, remove: noop, toggle: noop }, style: { setProperty: noop }, dataset: {} },
	querySelector: () => ({ setAttribute: noop }),
	createElement: () => ({ setAttribute: noop }),
	head: { append: noop },
	addEventListener: noop,
	removeEventListener: noop,
	visibilityState: "visible",
});
// i18n reads browser globals while loading, so the client is imported after they exist.
const { PrometheusClient } = await import("../src/lib/client.ts");

class FakeSocket {
	static last: FakeSocket | undefined;
	static readonly OPEN = 1;
	readyState = 0;
	binaryType = "";
	onmessage: ((ev: { data: unknown }) => void) | null = null;
	onclose: ((ev: { code: number }) => void) | null = null;
	sent: string[] = [];
	constructor(readonly url: string) {
		FakeSocket.last = this;
	}
	send(data: string) {
		this.sent.push(data);
	}
	close() {}
	hello() {
		this.readyState = 1;
		this.onmessage?.({ data: JSON.stringify({ type: "hello", authRequired: false }) });
	}
}

const make = () => new PrometheusClient({ wsUrl: "ws://x", httpBase: "http://x", label: "t" });

afterEach(() => vi.useRealTimers());

describe("connection watchdog", () => {
	it("keeps an idle socket across a throttled timer gap, but drops one whose ping goes unanswered", () => {
		vi.useFakeTimers();
		vi.stubGlobal("WebSocket", FakeSocket);
		const c = make();
		c.connect();
		const first = FakeSocket.last!;
		first.hello();
		expect(c.state).toBe("open");
		// A hidden window stretches the 15 s timer to a minute: that silence alone must not kill the connection.
		vi.setSystemTime(Date.now() + 120_000);
		vi.advanceTimersByTime(15_000);
		expect(c.state).toBe("open");
		expect(first.sent.some((m) => m.includes("ping"))).toBe(true);
		// The server answers: still fine on the next checks.
		first.onmessage?.({ data: JSON.stringify({ type: "pong" }) });
		vi.advanceTimersByTime(30_000);
		expect(c.state).toBe("open");
		// Now it stops answering: dropped after the ping has gone unanswered long enough.
		vi.advanceTimersByTime(60_000);
		expect(c.state).not.toBe("open");
		c.close();
	});
});
