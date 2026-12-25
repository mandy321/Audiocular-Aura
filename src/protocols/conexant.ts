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
 * WebHID sendReport(1, packet) prepends Report ID 1 on the wire, so byte 0 is txId low.
 */
export function buildConexantPacket(commandId: number, data: number[]): Uint8Array {
	const packet = new Uint8Array(CONEXANT_PACKET_SIZE);
	packet[0] = 1 & 0xff; // transaction ID low
	packet[1] = (1 >> 8) & 0xff; // transaction ID high

	const numWords = data.length;
	const p1Combined = (numWords & 0xff) | ((commandId & 0xfff) << 16);
	packet[2] = p1Combined & 0xff;
	packet[3] = (p1Combined >> 8) & 0xff;
	packet[4] = (p1Combined >> 16) & 0xff;
	packet[5] = (p1Combined >> 24) & 0xff;

	packet[6] = CONEXANT_MODULE_CTRL & 0xff;
	packet[7] = (CONEXANT_MODULE_CTRL >> 8) & 0xff;
	packet[8] = (CONEXANT_MODULE_CTRL >> 16) & 0xff;
	packet[9] = (CONEXANT_MODULE_CTRL >> 24) & 0xff;

	for (let i = 0; i < numWords; i++) {
		const offset = 10 + i * 4;
		if (offset + 3 >= packet.length) break;
		const val = data[i];
		packet[offset] = val & 0xff;
		packet[offset + 1] = (val >> 8) & 0xff;
		packet[offset + 2] = (val >> 16) & 0xff;
		packet[offset + 3] = (val >> 24) & 0xff;
	}

	return packet;
}
