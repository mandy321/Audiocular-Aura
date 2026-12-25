/**
 * Pure Savitech CB5100 PEQ packet encoder & decoder helpers.
 */
import { CMD_SAVI } from "../constants.ts";
import { computeBiquadCoeffs, encodeQ30Filter, toBytes } from "./biquad.ts";

export const SAVITECH_PACKET_SIZE = 36;

export interface SavitechBandParams {
	index: number;
	type: string;
	freq: number;
	q: number;
	gain: number;
}

const TYPE_TO_CODE: Record<string, number> = { PK: 2, LSQ: 1, HSQ: 3 };
const CODE_TO_TYPE: Record<number, string> = { 1: "LSQ", 2: "PK", 3: "HSQ" };

/**
 * Build a 36-byte Savitech PEQ write packet (offsets 27/29/31/33 match read format).
 */
export function encodeSavitechBandPacket(
	band: SavitechBandParams,
	globalGainDb: number,
	sampleRate = 96000,
): number[] {
	const coeffs = computeBiquadCoeffs(band.type, band.freq, band.gain, band.q, sampleRate);
	const bArr = encodeQ30Filter(coeffs);
	const freqBytes = toBytes(band.freq, 2);
	const qBytes = toBytes(Math.round(band.q * 256), 2);
	const gainBytes = toBytes(Math.round(band.gain * 256), 2);

	let m = Math.round(globalGainDb);
	if (m > 127) m = 127;
	if (m < -128) m = -128;
	if (m < 0) m = 256 + m;

	return [
		CMD_SAVI.WRITE,
		CMD_SAVI.PEQ,
		0x18,
		0x00,
		band.index,
		0x00,
		0x00,
		...bArr, // 20 bytes (7..26)
		...freqBytes, // 2 bytes (27..28)
		...qBytes, // 2 bytes (29..30)
		...gainBytes, // 2 bytes (31..32)
		TYPE_TO_CODE[band.type] || 2, // byte 33
		m, // byte 34
		0x00, // byte 35
	];
}

/**
 * Decode a Savitech PEQ read response (minimum 34 bytes).
 */
export function decodeSavitechBandReport(bytes: Uint8Array) {
	if (bytes.byteLength < 34) return null;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const index = bytes[4];
	const rawFreq = view.getUint16(27, true);
	const rawQ = view.getUint16(29, true);
	const rawGain = view.getInt16(31, true);
	const typeCode = bytes[33];

	const q = Math.round((rawQ / 256) * 100) / 100;
	const gain = Math.round((rawGain / 256) * 10) / 10;
	const type = CODE_TO_TYPE[typeCode] || "PK";
	const isInvalid =
		rawFreq === 0xffff ||
		rawFreq === 0 ||
		rawFreq > 24000 ||
		rawQ === 0xffff ||
		q > 100 ||
		q <= 0;

	return { index, freq: rawFreq, q, gain, type, isInvalid };
}
