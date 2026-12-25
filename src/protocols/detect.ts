/**
 * Pure USB VID/PID protocol matching helper.
 * Exact VID+PID entries always take precedence over wildcard VID-only entries.
 */

export interface DacEntry {
	vid: number;
	pid?: number;
	protocol: string;
	name?: string;
}

export function matchDacEntry(
	database: ReadonlyArray<DacEntry>,
	vendorId: number,
	productId: number,
): DacEntry | undefined {
	return (
		database.find((d) => d.vid === vendorId && d.pid === productId) ||
		database.find((d) => d.vid === vendorId && d.pid === undefined)
	);
}
