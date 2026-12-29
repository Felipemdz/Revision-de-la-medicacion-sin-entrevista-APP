import { describe, expect, it } from 'vitest';
import {
  buildSessionHistoryCsv,
  createSessionEntry,
  summarizeSessionHistory,
} from './sessionHistoryUtils';
import { HallazgoClinico, RevisionMedicacionResult } from '../types';

describe('sessionHistoryUtils', () => {
  it('creates anonymized entries, summarizes totals, and exports RFC-4180 CSV with UTF-8 BOM', () => {
    const findings: HallazgoClinico[] = [
      {
        id: 'hal-1',
        farmacos: 'Metformina',
        origen: 'PRM',
        categoria: 'Ajuste renal',
        prioridad: 'Alta',
        problema: 'Contraindicada con VFG 28 mL/min',
        sugerencia: 'suspender',
      },
      {
        id: 'hal-2',
        farmacos: 'Enalapril / Espironolactona',
        origen: 'Interacción',
        categoria: 'Interacción',
        prioridad: 'Moderada',
        problema: 'Riesgo de hiperkalemia',
        sugerencia: 'controlar K+',
      },
    ];

    const result: RevisionMedicacionResult = {
      resumenRapido: 'Ajuste renal, riesgo de "hiperkalemia"',
      hallazgos: findings,
      perfilPaciente: {
        diagnosticos: ['DM2', 'HTA'],
        medicamentos: [{ nombre: 'Metformina', dosis: '850 mg' }],
        totalMedicamentos: 6,
        polimedicacion: 'Polimedicación (≥5)',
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
          pa: null,
        },
        cargaAnticolinergica: {
          puntajeTotal: 3,
          nivel: 'Alta',
          farmacosContribuyentes: [{ nombre: 'Amitriptilina', puntaje: 3 }],
        },
        datosFaltantes: [],
        reglasDeterministicasActivadas: [],
      },
    };

    const entry = createSessionEntry({
      result,
      selectedFindings: findings,
      notaClinica: 'Revisión de Medicación\n- Metformina / Ajuste renal: ...',
    });

    expect(entry.edad).toBe(78);
    expect(entry.sexo).toBe('F');
    expect(entry.totalMedicamentos).toBe(6);
    expect(entry.vfgEfectiva).toBe(28);
    expect(entry.acbTotal).toBe(3);
    expect(entry.altaCount).toBe(1);
    expect(entry.moderadaCount).toBe(1);
    expect(entry.bajaCount).toBe(0);
    expect(entry.categorias).toEqual({
      'Ajuste renal': 1,
      Interacción: 1,
    });

    const stats = summarizeSessionHistory([entry]);
    expect(stats.totalRevisiones).toBe(1);
    expect(stats.totalHallazgos).toBe(2);
    expect(stats.totalAlta).toBe(1);
    expect(stats.totalModerada).toBe(1);
    expect(stats.categoriasOrdenadas).toHaveLength(2);

    const csv = buildSessionHistoryCsv([entry]);
    expect(csv.startsWith('\uFEFFFecha,Hora,Edad,Sexo,Total_Farmacos')).toBe(true);
    expect(csv).toContain('"Ajuste renal, riesgo de ""hiperkalemia"""');
    expect(csv).toContain('Ajuste renal:1 | Interacción:1');
  });
});
