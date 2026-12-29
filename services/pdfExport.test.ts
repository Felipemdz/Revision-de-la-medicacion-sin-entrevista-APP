import { describe, expect, it } from 'vitest';
import { sanitizeForPdf } from './pdfExport';

describe('pdfExport', () => {
  it('replaces unsupported Unicode glyphs with WinAnsi-safe equivalents while keeping Spanish accents', () => {
    const input =
      'Polimedicación ≥5 fármacos · Dosis ≤0.125 mg/día – control 7–14 días → “revisión” µg/L · ñandú';
    const output = sanitizeForPdf(input);

    expect(output).toBe(
      'Polimedicación >=5 fármacos | Dosis <=0.125 mg/día - control 7-14 días -> "revisión" ug/L | ñandú'
    );
  });
});
