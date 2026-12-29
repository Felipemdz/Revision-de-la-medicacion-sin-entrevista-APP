import { describe, expect, it } from 'vitest';
import {
  anonymizeClinicalText,
  detectSensitiveData,
  formatSensitiveSummary,
} from './privacyUtils';

const SAMPLE_APS_CASES = [
  `Paciente femenino 78 años, control cardiovascular APS. HTA, DM2, Falla Cardíaca FEy 40%, Osteoartrosis de rodilla.
Evolución: Refiere edema de EEII y dolor articular. Creatinina 1.8 mg/dL (previo 1.1), VFG 28 mL/min. K+: 5.4 mEq/L. PA: 155/90 mmHg.
Receta vigente:
- Enalapril 20 mg c/12 hrs
- Espironolactona 25 mg/día
- Furosemida 40 mg/día
- Metformina 850 mg c/12 hrs
- Celecoxib 200 mg c/12 hrs (iniciado hace 1 semana)
- Digoxina 0.25 mg/día
- Omeprazol 20 mg/día (uso continuo hace 3 años sin antecedente de úlcera ni HDA)
- Clopidogrel 75 mg/día`,
  `Paciente masculino 82 años, control crónico APS. DM2, HTA, insomnio crónico, antecedente de 2 caídas en último trimestre.
Evolución: Glicemias capilares matinales 58–65 mg/dL, HbA1c 6.1%. VFG 36 mL/min.
Terapia crónica actual:
- Glibenclamida 5 mg c/12 hrs
- Clonazepam 1 mg noche (hace 4 años)
- Amitriptilina 25 mg noche por dolor neuropático leve
- Enalapril 10 mg c/12 hrs
- Atorvastatina 20 mg noche
- Omeprazol 20 mg/día sin indicación documentada`,
  `Paciente masculino 68 años, FA crónica, HTA y DM2. Trae receta de extrasistema y control CESFAM.
Evolución: Consulta por cuadro bronquial agudo. ECG previo con QTc 485 ms. INR actual: 3.9. VFG 52 mL/min.
Terapia indicada:
- Acenocumarol 2 mg según esquema
- Amiodarona 200 mg/día
- Claritromicina 500 mg c/12 hrs por 7 días
- Losartán 50 mg c/12 hrs
- Candesartán 8 mg/día
- Vildagliptina 50 mg c/12 hrs
- Insulina NPH 22 UI AM / 10 UI PM`,
];

describe('privacyUtils', () => {
  it('detects and anonymizes Chilean RUTs with dots, without dots, and K verifier', () => {
    const input = 'RUT: 12.345.678-9 | RUN 9.876.543-K | sin puntos 15234890-k';
    const result = anonymizeClinicalText(input);

    expect(result.anonymizedText).toBe('RUT: [RUT] | RUN: [RUT] | sin puntos [RUT]');
    expect(result.replacementsCount).toBe(3);
    expect(result.items).toEqual([{ type: 'rut', label: 'RUT', count: 3 }]);
  });

  it('detects and anonymizes explicit labeled names, chart numbers, phones, and emails', () => {
    const input = [
      'Nombre: Juan Pérez Soto',
      'Ficha: 448219',
      'Fono: +56 9 8765 4321',
      'Correo: juan.perez@ejemplo.cl',
      'Paciente: María González López, control crónico',
    ].join('\n');

    const result = anonymizeClinicalText(input);

    expect(result.anonymizedText).toContain('Nombre: [NOMBRE]');
    expect(result.anonymizedText).toContain('Ficha: [FICHA]');
    expect(result.anonymizedText).toContain('[TELEFONO]');
    expect(result.anonymizedText).toContain('[EMAIL]');
    expect(result.anonymizedText).toContain('Paciente: [NOMBRE], control crónico');
    expect(result.anonymizedText).not.toContain('Juan Pérez Soto');
    expect(result.anonymizedText).not.toContain('448219');
    expect(result.anonymizedText).not.toContain('8765 4321');
    expect(result.anonymizedText).not.toContain('juan.perez@ejemplo.cl');
    expect(result.anonymizedText).not.toContain('María González López');
  });

  it('returns zero false positives on clinical data, dates, vitals, doses, and APS sample cases', () => {
    const clinicalNoise =
      'Control 12-05-2026. PA: 155/90 mmHg. FC 72 lpm. Metformina 850 mg c/12 hrs. VFG 28 mL/min. Paciente: femenino 78 años.';
    expect(detectSensitiveData(clinicalNoise)).toEqual([]);

    for (const sample of SAMPLE_APS_CASES) {
      expect(detectSensitiveData(sample)).toEqual([]);
      const res = anonymizeClinicalText(sample);
      expect(res.replacementsCount).toBe(0);
      expect(res.anonymizedText).toBe(sample);
    }
  });

  it('formats sensitive summary cleanly in Spanish', () => {
    const summary = formatSensitiveSummary([
      { type: 'rut', label: 'RUT', count: 2 },
      { type: 'ficha', label: 'ficha', count: 1 },
      { type: 'telefono', label: 'teléfono', count: 2 },
    ]);
    expect(summary).toBe('2 RUT, 1 ficha, 2 teléfonos');
  });
});
