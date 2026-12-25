/**
 * Pure Conexant / Freeman DSP (Moondrop FreeDSP) packet builder.
 */

export const CONEXANT_PACKET_SIZE = 61;
export const CONEXANT_MODULE_CTRL = 0xb32d2300;

export const CONEXANT_SAMPLE_RATES: ReadonlyArray<[number, number]> = [
	[4, 44100],
	[5, 48000],
	[6, 96000],
	[7, 192000],
	[8, 384000],
];

/**
 * Pack a Conexant transaction into a 61-byte little-endian WebHID report payload.
 * WebHID sendReport(1, packet) prepends Report ID 1 on the wire.
 *
 * Validated layout (verified on Moondrop FreeDSP 0x35D8:0x1496):
 * - Byte 0:     0x00
 * - Bytes 1–4:  count | (commandId << 16) (LE uint32)
 * - Bytes 5–8:  moduleId = 0xB32D2300 (LE uint32)
 * - Bytes 9–60: up to 13 LE uint32 data words
 */
export function buildConexantPacket(commandId: number, data: number[]): Uint8Array {
	const packet = new Uint8Array(CONEXANT_PACKET_SIZE);
	const view = new DataView(packet.buffer);
	const numWords = Math.min(data.length, 13);

	packet[0] = 0x00;
	const p1Combined = (numWords & 0xffff) | ((commandId & 0x7fff) << 16);
	view.setUint32(1, p1Combined >>> 0, true);
	view.setUint32(5, CONEXANT_MODULE_CTRL, true);

	for (let i = 0; i < numWords; i++) {
		view.setUint32(9 + i * 4, data[i] >>> 0, true);
	}

	return packet;
}
