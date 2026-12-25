/**
 * Pure RBJ Audio EQ Cookbook biquad math and fixed-point encoding helpers.
 */

export interface BiquadCoeffs {
	b0: number;
	b1: number;
	b2: number;
	a1: number;
	a2: number;
}

/**
 * Split an integer into `count` little-endian bytes.
 */
export function toBytes(n: number, count: number): number[] {
	return [...Array(count)].map((_, i) => (n >> (8 * i)) & 0xff);
}

/**
 * Calculate biquad filter coefficients (RBJ Audio EQ Cookbook).
 * Normalized by a0.
 */
export function computeBiquadCoeffs(
	type: string,
	freq: number,
	gain: number,
	q: number,
	sampleRate: number,
): BiquadCoeffs {
	const w0 = (2 * Math.PI * freq) / sampleRate;
	const alpha = Math.sin(w0) / (2 * q);
	const A = 10 ** (gain / 40);
	const cosw = Math.cos(w0);

	let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;

	switch (type) {
		case "NOTCH": {
			b0 = 1;
			b1 = -2 * cosw;
			b2 = 1;
			a0 = 1 + alpha;
			a1 = -2 * cosw;
			a2 = 1 - alpha;
			break;
		}
		case "LSQ": {
			const sa = 2 * Math.sqrt(A) * alpha;
			b0 = A * (A + 1 - (A - 1) * cosw + sa);
			b1 = 2 * A * (A - 1 - (A + 1) * cosw);
			b2 = A * (A + 1 - (A - 1) * cosw - sa);
			a0 = A + 1 + (A - 1) * cosw + sa;
			a1 = -2 * (A - 1 + (A + 1) * cosw);
			a2 = A + 1 + (A - 1) * cosw - sa;
			break;
		}
		case "HSQ": {
			const sb = 2 * Math.sqrt(A) * alpha;
			b0 = A * (A + 1 + (A - 1) * cosw + sb);
			b1 = -2 * A * (A - 1 + (A + 1) * cosw);
			b2 = A * (A + 1 + (A - 1) * cosw - sb);
			a0 = A + 1 - (A - 1) * cosw + sb;
			a1 = 2 * (A - 1 - (A + 1) * cosw);
			a2 = A + 1 - (A - 1) * cosw - sb;
			break;
		}
		case "PK":
		default: {
			b0 = 1 + alpha * A;
			b1 = -2 * cosw;
			b2 = 1 - alpha * A;
			a0 = 1 + alpha / A;
			a1 = -2 * cosw;
			a2 = 1 - alpha / A;
			break;
		}
	}

	const invA0 = 1 / a0;
	return {
		b0: b0 * invA0,
		b1: b1 * invA0,
		b2: b2 * invA0,
		a1: a1 * invA0,
		a2: a2 * invA0,
	};
}

/**
 * Encode biquad coefficients as 5 little-endian Q30 integers (20 bytes total)
 * matching Savitech CB5100 expectations (negated a1/a2).
 */
export function encodeQ30Filter(coeffs: BiquadCoeffs): number[] {
	const q30 = (v: number) => {
		const n = Math.round(v * 1073741824); // 2^30
		return toBytes(n, 4);
	};
	return [
		...q30(coeffs.b0),
		...q30(coeffs.b1),
		...q30(coeffs.b2),
		...q30(-coeffs.a1),
		...q30(-coeffs.a2),
	];
}

/**
 * Encode biquad coefficients as 5 Q22 signed integers for Conexant/Freeman DSP.
 */
export function encodeQ22Filter(coeffs: BiquadCoeffs): number[] {
	const scale = 4194304; // 2^22
	return [
		coeffs.b0,
		coeffs.b1,
		coeffs.b2,
		-coeffs.a1,
		-coeffs.a2,
	].map((c) => Math.round(c * scale));
}
