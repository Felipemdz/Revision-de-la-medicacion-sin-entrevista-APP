import { describe, expect, it } from 'vitest';
import {
  composeEvolutionWithQuickData,
  countFilledQuickFields,
  EMPTY_QUICK_CLINICAL_DATA,
} from './clinicalInputUtils';
import { analyzeClinicalTextDeterministic } from './clinicalRules';

describe('clinicalInputUtils', () => {
  it('counts filled fields accurately', () => {
    expect(countFilledQuickFields(EMPTY_QUICK_CLINICAL_DATA)).toBe(0);
    expect(
      countFilledQuickFields({
        ...EMPTY_QUICK_CLINICAL_DATA,
        edad: '78',
        sexo: 'F',
        creatininaMgDl: '1.8',
      })
    ).toBe(3);
  });

  it('returns raw evolution unchanged when no quick clinical data is entered', () => {
    const raw = 'Control crónico APS. Metformina 850 mg c/12 hrs.';
    expect(composeEvolutionWithQuickData(raw, EMPTY_QUICK_CLINICAL_DATA)).toBe(raw);
  });

  it('composes structured header compatible with deterministic clinical rules', () => {
    const raw = 'Receta vigente:\n- Metformina 850 mg c/12 hrs\n- Enalapril 10 mg c/12 hrs';
    const composed = composeEvolutionWithQuickData(raw, {
      edad: '78',
      sexo: 'F',
      pesoKg: '62',
      creatininaMgDl: '1.8',
      vfg: '',
      potasioMeqL: '5.3',
      hba1cPct: '7.1',
      pa: '148/86',
      inr: '',
      alergias: 'Penicilina',
    });

    expect(composed).toContain('Paciente femenino 78 años, peso 62 kg.');
    expect(composed).toContain('Creatinina 1.8 mg/dL');
    expect(composed).toContain('K+: 5.3 mEq/L');
    expect(composed).toContain('Alergias/RAM previas: Penicilina.');
    expect(composed).toContain('Metformina 850 mg c/12 hrs');

    const analysis = analyzeClinicalTextDeterministic(composed);
    expect(analysis.perfilBase.parametros.edad).toBe(78);
    expect(analysis.perfilBase.parametros.sexo).toBe('F');
    expect(analysis.perfilBase.parametros.vfgCkdEpi).toBeGreaterThanOrEqual(27);
    expect(analysis.perfilBase.parametros.vfgCkdEpi).toBeLessThanOrEqual(30);
    expect(analysis.perfilBase.parametros.crClCockcroftGault).toBeGreaterThan(20);
    expect(analysis.alertasDeterministicas.map((a) => a.code)).toContain('METFORMINA_ERC_G4');
  });
});
