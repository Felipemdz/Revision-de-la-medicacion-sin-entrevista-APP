import {
  HallazgoClinico,
  RevisionMedicacionResult,
  SessionReviewEntry,
} from '../types';
import { normalizeCategoryLabel } from './formatUtils';

export const SESSION_HISTORY_STORAGE_KEY = 'rm_aps_session_history_v1';
const MAX_ENTRIES = 100;

export function createSessionEntry(params: {
  result: RevisionMedicacionResult;
  selectedFindings: HallazgoClinico[];
  notaClinica: string;
}): SessionReviewEntry {
  const { result, selectedFindings, notaClinica } = params;
  const perfil = result.perfilPaciente;

  let altaCount = 0;
  let moderadaCount = 0;
  let bajaCount = 0;
  const categorias: Record<string, number> = {};

  for (const h of selectedFindings) {
    if (h.prioridad === 'Alta') altaCount += 1;
    else if (h.prioridad === 'Moderada') moderadaCount += 1;
    else bajaCount += 1;

    const cat = normalizeCategoryLabel(h.categoria, h.origen);
    categorias[cat] = (categorias[cat] ?? 0) + 1;
  }

  return {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    edad: perfil?.parametros.edad ?? null,
    sexo: perfil?.parametros.sexo ?? null,
    totalMedicamentos: perfil?.totalMedicamentos ?? 0,
    vfgEfectiva: perfil?.parametros.vfgEfectiva ?? null,
    acbTotal: perfil?.cargaAnticolinergica.puntajeTotal ?? 0,
    totalHallazgos: selectedFindings.length,
    altaCount,
    moderadaCount,
    bajaCount,
    categorias,
    resumenRapido: result.resumenRapido || '',
    notaClinica,
  };
}

export function summarizeSessionHistory(entries: SessionReviewEntry[]) {
  let totalHallazgos = 0;
  let totalAlta = 0;
  let totalModerada = 0;
  let totalBaja = 0;
  const catTotals: Record<string, number> = {};

  for (const entry of entries) {
    totalHallazgos += entry.totalHallazgos;
    totalAlta += entry.altaCount;
    totalModerada += entry.moderadaCount;
    totalBaja += entry.bajaCount;
    for (const [cat, count] of Object.entries(entry.categorias)) {
      catTotals[cat] = (catTotals[cat] ?? 0) + count;
    }
  }

  const categoriasOrdenadas = Object.entries(catTotals)
    .map(([categoria, count]) => ({ categoria, count }))
    .sort((a, b) => b.count - a.count || a.categoria.localeCompare(b.categoria));

  return {
    totalRevisiones: entries.length,
    totalHallazgos,
    totalAlta,
    totalModerada,
    totalBaja,
    categoriasOrdenadas,
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSessionHistoryCsv(entries: SessionReviewEntry[]): string {
  const headers = [
    'Fecha',
    'Hora',
    'Edad',
    'Sexo',
    'Total_Farmacos',
    'VFG_mL_min',
    'ACB',
    'Total_Hallazgos',
    'Prioridad_Alta',
    'Prioridad_Moderada',
    'Prioridad_Baja',
    'Categorias',
    'Resumen',
  ];

  const rows = entries.map((entry) => {
    const dt = new Date(entry.timestamp);
    const fecha = Number.isNaN(dt.getTime()) ? '' : dt.toISOString().slice(0, 10);
    const hora = Number.isNaN(dt.getTime())
      ? ''
      : dt.toTimeString().slice(0, 5);
    const catSummary = Object.entries(entry.categorias)
      .map(([cat, count]) => `${cat}:${count}`)
      .join(' | ');

    return [
      fecha,
      hora,
      entry.edad ?? '',
      entry.sexo ?? '',
      entry.totalMedicamentos,
      entry.vfgEfectiva ?? '',
      entry.acbTotal,
      entry.totalHallazgos,
      entry.altaCount,
      entry.moderadaCount,
      entry.bajaCount,
      catSummary,
      entry.resumenRapido,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // Include UTF-8 BOM for direct compatibility with Excel in Spanish
  return `\uFEFF${[headers.join(','), ...rows].join('\n')}`;
}

export function loadSessionHistory(): SessionReviewEntry[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(SESSION_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_ENTRIES) : [];
  } catch {
    return [];
  }
}

export function saveSessionHistory(entries: SessionReviewEntry[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      SESSION_HISTORY_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_ENTRIES))
    );
  } catch {
    // Ignore storage quota or blocked-storage errors
  }
}
