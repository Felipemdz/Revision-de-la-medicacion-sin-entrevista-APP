import { describe, expect, it } from 'vitest';
import {
  analyzeClinicalTextDeterministic,
  buildDeterministicPromptContext,
  calculateAnticholinergicBurden,
  calculateCkdEpi2021,
  calculateCockcroftGault,
  classifyErcStage,
} from './clinicalRules';

const CASE_1_TRIPLE_WHAMMY = `Paciente femenino 78 años, control cardiovascular APS. HTA, DM2, Falla Cardíaca FEy 40%, Osteoartrosis de rodilla.
Evolución: Refiere edema de EEII y dolor articular. Creatinina 1.8 mg/dL (previo 1.1), VFG 28 mL/min. K+: 5.4 mEq/L. PA: 155/90 mmHg.
Receta vigente:
- Enalapril 20 mg c/12 hrs
- Espironolactona 25 mg/día
- Furosemida 40 mg/día
- Metformina 850 mg c/12 hrs
- Celecoxib 200 mg c/12 hrs (iniciado hace 1 semana)
- Digoxina 0.25 mg/día
- Omeprazol 20 mg/día (uso continuo hace 3 años sin antecedente de úlcera ni HDA)
- Clopidogrel 75 mg/día`;

const CASE_2_BEERS_STOPP = `Paciente masculino 82 años, control crónico APS. DM2, HTA, insomnio crónico, antecedente de 2 caídas en último trimestre.
Evolución: Glicemias capilares matinales 58–65 mg/dL, HbA1c 6.1%. VFG 36 mL/min.
Terapia crónica actual:
- Glibenclamida 5 mg c/12 hrs
- Clonazepam 1 mg noche (hace 4 años)
- Amitriptilina 25 mg noche por dolor neuropático leve
- Enalapril 10 mg c/12 hrs
- Atorvastatina 20 mg noche
- Omeprazol 20 mg/día sin indicación documentada`;

const CASE_3_DUPLICITY_QTC = `Paciente masculino 68 años, FA crónica, HTA y DM2. Trae receta de extrasistema y control CESFAM.
Evolución: Consulta por cuadro bronquial agudo. ECG previo con QTc 485 ms. INR actual: 3.9. VFG 52 mL/min.
Terapia indicada:
- Acenocumarol 2 mg según esquema
- Amiodarona 200 mg/día
- Claritromicina 500 mg c/12 hrs por 7 días
- Losartán 50 mg c/12 hrs
- Candesartán 8 mg/día
- Vildagliptina 50 mg c/12 hrs
- Insulina NPH 22 UI AM / 10 UI PM`;

describe('clinicalRules', () => {
  it('calculates CKD-EPI 2021 and classifies ERC stages accurately', () => {
    const vfgFemale = calculateCkdEpi2021(1.8, 78, 'F');
    expect(vfgFemale).toBeGreaterThanOrEqual(27);
    expect(vfgFemale).toBeLessThanOrEqual(30);
    expect(classifyErcStage(28)).toBe('G4');

    const vfgMale = calculateCkdEpi2021(1.2, 65, 'M');
    expect(vfgMale).toBeGreaterThanOrEqual(64);
    expect(vfgMale).toBeLessThanOrEqual(70);
    expect(classifyErcStage(vfgMale)).toBe('G2');

    expect(classifyErcStage(95)).toBe('G1');
    expect(classifyErcStage(52)).toBe('G3a');
    expect(classifyErcStage(36)).toBe('G3b');
    expect(classifyErcStage(12)).toBe('G5');
  });

  it('calculates Cockcroft-Gault for male and female patients', () => {
    // Male 70a, 70kg, Cr 1.4 => ((70 * 70) / (72 * 1.4)) = 48.6 => 49
    expect(calculateCockcroftGault(1.4, 70, 'M', 70)).toBe(49);
    // Female 70a, 70kg, Cr 1.4 => 48.6 * 0.85 = 41.3 => 41
    expect(calculateCockcroftGault(1.4, 70, 'F', 70)).toBe(41);
  });

  it('calculates Anticholinergic Cognitive Burden (ACB) correctly', () => {
    expect(calculateAnticholinergicBurden([{ nombre: 'Enalapril', dosis: '10 mg' }])).toEqual({
      puntajeTotal: 0,
      nivel: 'Nula',
      farmacosContribuyentes: [],
    });

    expect(
      calculateAnticholinergicBurden([{ nombre: 'Ciclobenzaprina', dosis: '10 mg' }]).nivel
    ).toBe('Moderada');

    const high = calculateAnticholinergicBurden([
      { nombre: 'Amitriptilina', dosis: '25 mg' },
      { nombre: 'Clorfenamina', dosis: '4 mg' },
    ]);
    expect(high.puntajeTotal).toBe(6);
    expect(high.nivel).toBe('Alta');
    expect(high.farmacosContribuyentes).toHaveLength(2);
  });

  it('analyzes APS Case 1 (Triple Whammy, Metformina, Espironolactona, Digoxina)', () => {
    const res = analyzeClinicalTextDeterministic(CASE_1_TRIPLE_WHAMMY);
    const { parametros, totalMedicamentos, polimedicacion } = res.perfilBase;
    const codes = res.alertasDeterministicas.map((a) => a.code);

    expect(parametros.edad).toBe(78);
    expect(parametros.sexo).toBe('F');
    expect(parametros.vfgEfectiva).toBe(28);
    expect(parametros.estadioERC).toBe('G4');
    expect(parametros.potasioMeqL).toBe(5.4);
    expect(parametros.pa).toBe('155/90');
    expect(totalMedicamentos).toBe(8);
    expect(polimedicacion).toBe('Polimedicación (≥5)');
    expect(codes).toContain('TRIPLE_WHAMMY');
    expect(codes).toContain('METFORMINA_ERC_G4');
    expect(codes).toContain('ESPIRONOLACTONA_SEGURIDAD');
    expect(codes).toContain('DIGOXINA_ERC');
  });

  it('analyzes APS Case 2 (Beers/STOPP, Glibenclamida, ACB >= 3)', () => {
    const res = analyzeClinicalTextDeterministic(CASE_2_BEERS_STOPP);
    const { parametros, totalMedicamentos, cargaAnticolinergica } = res.perfilBase;
    const codes = res.alertasDeterministicas.map((a) => a.code);

    expect(parametros.edad).toBe(82);
    expect(parametros.hba1cPct).toBe(6.1);
    expect(parametros.vfgEfectiva).toBe(36);
    expect(parametros.estadioERC).toBe('G3b');
    expect(totalMedicamentos).toBe(6);
    expect(cargaAnticolinergica.puntajeTotal).toBeGreaterThanOrEqual(3);
    expect(cargaAnticolinergica.nivel).toBe('Alta');
    expect(codes).toContain('GLIBENCLAMIDA_BEERS_ERC');
    expect(codes).toContain('CARGA_ANTICOLINERGICA_ALTA');
  });

  it('analyzes APS Case 3 (Duplicity ARA-II, QTc additive, INR)', () => {
    const res = analyzeClinicalTextDeterministic(CASE_3_DUPLICITY_QTC);
    const { parametros, totalMedicamentos } = res.perfilBase;
    const codes = res.alertasDeterministicas.map((a) => a.code);

    expect(parametros.qtcMs).toBe(485);
    expect(parametros.inr).toBe(3.9);
    expect(parametros.vfgEfectiva).toBe(52);
    expect(parametros.estadioERC).toBe('G3a');
    expect(totalMedicamentos).toBe(7);
    expect(codes).toContain('DUPLICIDAD_ARA2');
    expect(codes).toContain('QTC_ADITIVO');
  });

  it('detects missing critical lab data and auto-calculates CKD-EPI when VFG is omitted', () => {
    const noLabs = `Control crónico APS.
Receta:
- Metformina 850 mg c/12 hrs
- Enalapril 10 mg c/12 hrs
- Acenocumarol 2 mg/día`;

    const resMissing = analyzeClinicalTextDeterministic(noLabs);
    const missingText = resMissing.perfilBase.datosFaltantes.join(' | ');
    expect(missingText).toMatch(/creatinina\/VFG/i);
    expect(missingText).toMatch(/Potasio/i);
    expect(missingText).toMatch(/INR/i);

    const withCreaOnly = `Paciente femenino 78 años, peso 62 kg. Creatinina 1,8 mg/dL.
- Metformina 850 mg c/12 hrs`;
    const resCalc = analyzeClinicalTextDeterministic(withCreaOnly);
    expect(resCalc.perfilBase.parametros.vfgDocumentada).toBeNull();
    expect(resCalc.perfilBase.parametros.vfgCkdEpi).toBeGreaterThanOrEqual(27);
    expect(resCalc.perfilBase.parametros.vfgCkdEpi).toBeLessThanOrEqual(30);
    expect(resCalc.perfilBase.parametros.crClCockcroftGault).toBeGreaterThan(20);
    expect(resCalc.alertasDeterministicas.map((a) => a.code)).toContain('METFORMINA_ERC_G4');

    const promptContext = buildDeterministicPromptContext(resCalc);
    expect(promptContext).toContain('CKD-EPI 2021');
  });

  it('includes clinical traceability metadata on every deterministic alert', () => {
    const res = analyzeClinicalTextDeterministic(CASE_1_TRIPLE_WHAMMY);
    expect(res.alertasDeterministicas.length).toBeGreaterThan(0);

    for (const alerta of res.alertasDeterministicas) {
      expect(['Necesidad', 'Efectividad', 'Seguridad']).toContain(alerta.clasificacionPRM);
      expect(alerta.criterioClinico.trim().length).toBeGreaterThan(0);
      expect(alerta.fundamento.trim().length).toBeGreaterThan(0);
      expect(alerta.monitoreo.trim().length).toBeGreaterThan(0);
    }
  });
});
