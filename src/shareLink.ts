/**
 * Compact URL-hash codec for sharing EQ presets with zero backend (#eq=...).
 */
import type { Band } from "./main.ts";

export interface SharedEqPayload {
	gain: number;
	bands: Array<{ f: number; g: number; q: number; t: string; e: boolean }>;
}

export function encodeEqToHash(bands: Band[], globalGain: number): string {
	const payload: SharedEqPayload = {
		gain: Math.round(globalGain * 10) / 10,
		bands: bands.map((b) => ({
			f: Math.round(b.freq),
			g: Math.round(b.gain * 10) / 10,
			q: Math.round(b.q * 100) / 100,
			t: b.type,
			e: b.enabled,
		})),
	};
	const json = JSON.stringify(payload);
	const b64 = btoa(unescape(encodeURIComponent(json)))
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
	return `#eq=${b64}`;
}

export function decodeEqFromHash(hash: string): { globalGain: number; bands: Band[] } | null {
	if (!hash || !hash.startsWith("#eq=")) return null;
	try {
		const raw = hash.slice(4).replace(/-/g, "+").replace(/_/g, "/");
		const padded = raw + "=".repeat((4 - (raw.length % 4)) % 4);
		const json = decodeURIComponent(escape(atob(padded)));
		const parsed = JSON.parse(json) as SharedEqPayload;
		if (!parsed || !Array.isArray(parsed.bands) || parsed.bands.length === 0) return null;
		const bands: Band[] = parsed.bands.slice(0, 10).map((b, i) => ({
			index: i,
			freq: Math.max(20, Math.min(20000, Number(b.f) || 1000)),
			gain: Math.max(-24, Math.min(24, Number(b.g) || 0)),
			q: Math.max(0.1, Math.min(20, Number(b.q) || 0.75)),
			type: b.t === "LSQ" || b.t === "HSQ" || b.t === "NOTCH" ? b.t : "PK",
			enabled: b.e !== false,
		}));
		return {
			globalGain: Math.max(-24, Math.min(12, Number(parsed.gain) || 0)),
			bands,
		};
	} catch {
		return null;
	}
}
