import { describe, expect, it } from "vitest";
import { computeBiquadCoeffs, encodeQ22Filter, encodeQ30Filter } from "../src/protocols/biquad.ts";
import { buildConexantPacket, CONEXANT_MODULE_CTRL, CONEXANT_PACKET_SIZE } from "../src/protocols/conexant.ts";
import { matchDacEntry } from "../src/protocols/detect.ts";
import { decodeSavitechBandReport, encodeSavitechBandPacket, SAVITECH_PACKET_SIZE } from "../src/protocols/savitech.ts";
import devicesJson from "../devices.json";

describe("biquad math", () => {
	it("produces a unity pass-through filter at 0 dB gain", () => {
		const c = computeBiquadCoeffs("PK", 1000, 0, 0.75, 96000);
		expect(c.b0).toBeCloseTo(1, 6);
		expect(c.b2).toBeCloseTo(1 - c.a2 ? c.a2 : c.b2, 6);
		// At 0 dB, numerator equals denominator
		expect(c.b1).toBeCloseTo(c.a1, 6);
		expect(c.b2).toBeCloseTo(c.a2, 6);
	});

	it("encodes Q30 filter into 20 bytes and Q22 filter into 5 ints", () => {
		const c = computeBiquadCoeffs("PK", 1000, 3, 1.2, 48000);
		expect(encodeQ30Filter(c)).toHaveLength(20);
		expect(encodeQ22Filter(c)).toHaveLength(5);
	});
});

describe("Savitech PEQ packet codec", () => {
	it("round-trips band parameters at offsets 27/29/31/33", () => {
		const raw = encodeSavitechBandPacket(
			{ index: 3, type: "LSQ", freq: 120, q: 0.75, gain: -4.5 },
			-5,
			96000,
		);
		expect(raw).toHaveLength(SAVITECH_PACKET_SIZE);

		const decoded = decodeSavitechBandReport(new Uint8Array(raw));
		expect(decoded).not.toBeNull();
		expect(decoded!.index).toBe(3);
		expect(decoded!.type).toBe("LSQ");
		expect(decoded!.freq).toBe(120);
		expect(decoded!.q).toBeCloseTo(0.75, 2);
		expect(decoded!.gain).toBeCloseTo(-4.5, 1);
		expect(decoded!.isInvalid).toBe(false);
	});

	it("flags uninitialized 0xFFFF flash data as invalid", () => {
		const bad = new Uint8Array(SAVITECH_PACKET_SIZE).fill(0xff);
		bad[4] = 0;
		const decoded = decodeSavitechBandReport(bad);
		expect(decoded?.isInvalid).toBe(true);
	});
});

describe("Conexant / FreeDSP packet builder", () => {
	it("omits duplicate Report ID byte and aligns moduleId at bytes 6..9", () => {
		const data = [4, 1, 3, 0x11223344, 0, 0, 0, 0, 0, 0, 0, 0, 0];
		const packet = buildConexantPacket(190, data);

		expect(packet).toHaveLength(CONEXANT_PACKET_SIZE);
		// txId = 1 at bytes 0..1 (no duplicate Report ID byte)
		expect(packet[0]).toBe(1);
		expect(packet[1]).toBe(0);

		const view = new DataView(packet.buffer);
		// p1 word at bytes 2..5
		const p1 = view.getUint32(2, true);
		expect(p1 & 0xff).toBe(data.length);
		expect((p1 >>> 16) & 0xfff).toBe(190);
		// moduleId at bytes 6..9
		expect(view.getUint32(6, true)).toBe(CONEXANT_MODULE_CTRL);
		// first data word at bytes 10..13
		expect(view.getUint32(10, true)).toBe(4);
	});
});

describe("VID/PID protocol detection", () => {
	it("prioritizes exact VID+PID match over wildcard VID entry", () => {
		const match = matchDacEntry(devicesJson, 13058, 17175);
		expect(match?.name).toBe("Audiocular Aura Pro");
		expect(match?.protocol).toBe("SAVITECH");
	});

	it("falls back to wildcard VID entry when PID is unknown", () => {
		const match = matchDacEntry(devicesJson, 13058, 0xffff);
		expect(match?.name).toBe("Audiocular Aura");
	});
});
