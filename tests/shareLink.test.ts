import { describe, expect, it } from "vitest";
import { decodeEqFromHash, encodeEqToHash } from "../src/shareLink.ts";

describe("shareable EQ URL hash codec", () => {
	it("round-trips 10-band EQ and global preamp cleanly", () => {
		const bands = [
			{ index: 0, freq: 31, gain: 4.5, q: 0.75, type: "LSQ", enabled: true },
			{ index: 1, freq: 1000, gain: -3.2, q: 1.4, type: "PK", enabled: false },
		];
		const hash = encodeEqToHash(bands, -4.5);
		expect(hash.startsWith("#eq=")).toBe(true);

		const decoded = decodeEqFromHash(hash);
		expect(decoded).not.toBeNull();
		expect(decoded!.globalGain).toBe(-4.5);
		expect(decoded!.bands).toHaveLength(2);
		expect(decoded!.bands[0]).toMatchObject({ freq: 31, gain: 4.5, q: 0.75, type: "LSQ", enabled: true });
		expect(decoded!.bands[1]).toMatchObject({ freq: 1000, gain: -3.2, q: 1.4, type: "PK", enabled: false });
	});

	it("returns null for invalid or missing hashes", () => {
		expect(decodeEqFromHash("")).toBeNull();
		expect(decodeEqFromHash("#other")).toBeNull();
		expect(decodeEqFromHash("#eq=%%%notbase64%%%")).toBeNull();
	});
});
