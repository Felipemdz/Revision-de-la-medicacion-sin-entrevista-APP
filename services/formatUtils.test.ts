import { describe, expect, it } from 'vitest';
import {
  formatClinicalNote,
  formatClinicalOutput,
  formatSingleFinding,
  normalizeCategoryLabel,
  normalizeDrugLabel,
} from './formatUtils';
import { HallazgoClinico, PerfilPacienteExtraido } from '../types';

describe('formatUtils', () => {
  it('normalizes drug separators consistently', () => {
    expect(normalizeDrugLabel('Enalapril + Espironolactona')).toBe('Enalapril / Espironolactona');
    expect(normalizeDrugLabel('Amiodarona y Claritromicina')).toBe('Amiodarona / Claritromicina');
    expect(normalizeDrugLabel('**Metformina**')).toBe('Metformina');
  });

  it('normalizes clinical categories accurately', () => {
    expect(normalizeCategoryLabel('Beers/STOPP', 'PRM')).toBe('Beers-STOPP');
    expect(normalizeCategoryLabel('Ajuste renal (VFG)', 'PRM')).toBe('Ajuste renal');
    expect(normalizeCategoryLabel('Interacción mayor', 'Interacción')).toBe('Interacción');
    expect(normalizeCategoryLabel('', 'PRM')).toBe('Seguridad');
  });

  it('formats PRM and Interaction findings cleanly in 1 line without duplicate prefixes', () => {
    const prm: HallazgoClinico = {
      id: 'hal-1',
      farmacos: '**Metformina**',
      origen: 'PRM',
      categoria: 'Ajuste renal',
      prioridad: 'Alta',
      problema: '"Contraindicada con VFG 28 mL/min por riesgo de acidosis láctica."',
      sugerencia: 'Se sugiere suspender y evaluar alternativa.',
    };
    expect(formatSingleFinding(prm)).toBe(
      '- Metformina / Ajuste renal: Contraindicada con VFG 28 mL/min por riesgo de acidosis láctica. Se sugiere suspender y evaluar alternativa.'
    );

    const interaction: HallazgoClinico = {
      id: 'hal-2',
      farmacos: 'Enalapril + Espironolactona',
      origen: 'Interacción',
      categoria: 'Interacción',
      prioridad: 'Alta',
      problema: 'Riesgo de hiperkalemia grave con K+ 5.4 mEq/L',
      sugerencia: 'Manejo: suspender espironolactona y controlar K+/Crea',
    };
    expect(formatSingleFinding(interaction)).toBe(
      '- Enalapril / Espironolactona (Interacción): Riesgo de hiperkalemia grave con K+ 5.4 mEq/L. Se sugiere suspender espironolactona y controlar K+/Crea.'
    );
  });

  it('formats clinical note both empty and with selected findings', () => {
    expect(formatClinicalNote([])).toBe(
      'Revisión de Medicación\n- Sin hallazgos farmacoterapéuticos relevantes en los antecedentes revisados.'
    );

    const note = formatClinicalNote([
      {
        id: 'hal-1',
        farmacos: 'Glibenclamida',
        origen: 'PRM',
        categoria: 'Beers/STOPP',
        prioridad: 'Alta',
        problema: 'Alto riesgo de hipoglicemia en paciente 82 años',
        sugerencia: 'suspender y cambiar por alternativa segura',
      },
    ]);
    expect(note).toBe(
      'Revisión de Medicación\n- Glibenclamida / Beers-STOPP: Alto riesgo de hipoglicemia en paciente 82 años. Se sugiere suspender y cambiar por alternativa segura.'
    );
  });

  it('appends suggested missing controls only when requested', () => {
    const note = formatClinicalNote(
      [
        {
          id: 'hal-1',
          farmacos: 'Metformina',
          origen: 'PRM',
          categoria: 'Ajuste renal',
          prioridad: 'Alta',
          problema: 'Falta función renal reciente',
          sugerencia: 'controlar creatinina/VFG',
        },
      ],
      ['Función renal (creatinina/VFG)', 'Potasio sérico (K+).']
    );

    expect(note).toBe(
      [
        'Revisión de Medicación',
        '- Metformina / Ajuste renal: Falta función renal reciente. Se sugiere controlar creatinina/VFG.',
        '',
        'Antecedentes sugeridos a controlar:',
        '- Función renal (creatinina/VFG).',
        '- Potasio sérico (K+).',
      ].join('\n')
    );
  });

  it('formats output in sismaule, soap, and interconsulta modes', () => {
    const findings: HallazgoClinico[] = [
      {
        id: 'hal-1',
        farmacos: 'Metformina',
        origen: 'PRM',
        categoria: 'Ajuste renal',
        prioridad: 'Alta',
        problema: 'Contraindicada con VFG 28 mL/min',
        sugerencia: 'suspender metformina',
        monitoreo: 'Controlar VFG en 1 mes',
      },
      {
        id: 'hal-2',
        farmacos: 'Omeprazol',
        origen: 'PRM',
        categoria: 'Necesidad',
        prioridad: 'Baja',
        problema: 'Uso prolongado sin indicación documentada',
        sugerencia: 'revaluar desprescripción',
      },
    ];

    const perfil: PerfilPacienteExtraido = {
      diagnosticos: ['DM2', 'HTA'],
      medicamentos: [{ nombre: 'Metformina', dosis: '850 mg c/12 hrs' }],
      totalMedicamentos: 1,
      polimedicacion: 'No',
      parametros: {
        edad: 78,
        sexo: 'F',
        pesoKg: null,
        creatininaMgDl: 1.8,
        vfgDocumentada: 28,
        vfgCkdEpi: 28,
        vfgEfectiva: 28,
        estadioERC: 'G4',
        crClCockcroftGault: null,
        potasioMeqL: 5.4,
        hba1cPct: null,
        inr: null,
        qtcMs: null,
        pa: '155/90',
      },
      cargaAnticolinergica: {
        puntajeTotal: 0,
        nivel: 'Nula',
        farmacosContribuyentes: [],
      },
      datosFaltantes: ['HbA1c reciente'],
      reglasDeterministicasActivadas: [],
    };

    const sismaule = formatClinicalOutput({
      format: 'sismaule',
      selectedFindings: findings,
      perfilPaciente: perfil,
    });
    expect(sismaule.startsWith('Revisión de Medicación\n')).toBe(true);

    const soap = formatClinicalOutput({
      format: 'soap',
      selectedFindings: findings,
      resumenRapido: 'Ajuste renal prioritario.',
      perfilPaciente: perfil,
      missingDataToInclude: ['HbA1c reciente'],
    });
    expect(soap).toContain('O (Datos objetivos):');
    expect(soap).toContain('VFG 28 mL/min (G4)');
    expect(soap).toContain('A (Evaluación farmacoterapéutica):');
    expect(soap).toContain('P (Plan farmacéutico):');
    expect(soap).toContain('Monitoreo: Controlar VFG en 1 mes.');
    expect(soap).toContain('Antecedentes sugeridos a controlar:');

    const interconsulta = formatClinicalOutput({
      format: 'interconsulta',
      selectedFindings: findings,
      perfilPaciente: perfil,
      missingDataToInclude: ['HbA1c reciente'],
    });
    expect(interconsulta).toContain('Sugerencia Farmacoterapéutica');
    expect(interconsulta).toContain('Prioridad Alta:');
    expect(interconsulta).toContain('Prioridad Baja:');
    expect(interconsulta).not.toContain('Prioridad Moderada:');
    expect(interconsulta).toContain('  Monitoreo: Controlar VFG en 1 mes.');
  });
});
