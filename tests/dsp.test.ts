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
	it("uses the validated 61-byte CAF layout (0x00, packed cmd@1..4, moduleId@5..8, words@9..60)", () => {
		const data = [4, 1, 3, 0x11223344, 0, 0, 0, 0, 0, 0, 0, 0, 0];
		const packet = buildConexantPacket(190, data);

		expect(packet).toHaveLength(CONEXANT_PACKET_SIZE);
		// Byte 0 is 0x00 (Report ID 1 is prepended separately by WebHID)
		expect(packet[0]).toBe(0x00);

		const view = new DataView(packet.buffer);
		// p1 word at bytes 1..4: count | (command << 16)
		const p1 = view.getUint32(1, true);
		expect(p1 & 0xffff).toBe(data.length);
		expect((p1 >>> 16) & 0x7fff).toBe(190);
		// moduleId at bytes 5..8
		expect(view.getUint32(5, true)).toBe(CONEXANT_MODULE_CTRL);
		// first data word at bytes 9..12
		expect(view.getUint32(9, true)).toBe(4);
		expect(view.getUint32(21, true)).toBe(0x11223344);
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
