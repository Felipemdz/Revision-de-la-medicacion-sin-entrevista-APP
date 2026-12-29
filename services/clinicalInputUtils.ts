import { QuickClinicalData } from '../types';

export const EMPTY_QUICK_CLINICAL_DATA: QuickClinicalData = {
  edad: '',
  sexo: '',
  pesoKg: '',
  creatininaMgDl: '',
  vfg: '',
  potasioMeqL: '',
  hba1cPct: '',
  pa: '',
  inr: '',
  alergias: '',
};

export function countFilledQuickFields(data: QuickClinicalData): number {
  return (Object.values(data) as string[]).filter((val) => val.trim().length > 0).length;
}

/**
 * Compone un encabezado clínico estructurado con los datos rápidos ingresados
 * usando la misma nomenclatura que reconoce extractClinicalParameters().
 * Si no hay datos rápidos, retorna evolutionText sin modificaciones.
 */
export function composeEvolutionWithQuickData(
  evolutionText: string,
  quickData: QuickClinicalData
): string {
  if (countFilledQuickFields(quickData) === 0) {
    return evolutionText;
  }

  const demoParts: string[] = [];
  const edad = quickData.edad.trim();
  const sexo = quickData.sexo;
  const peso = quickData.pesoKg.trim();

  if (sexo && edad) {
    demoParts.push(`Paciente ${sexo === 'F' ? 'femenino' : 'masculino'} ${edad} años`);
  } else if (edad) {
    demoParts.push(`Edad: ${edad} años`);
  } else if (sexo) {
    demoParts.push(`Sexo: ${sexo === 'F' ? 'femenino' : 'masculino'}`);
  }

  if (peso) {
    demoParts.push(`peso ${peso} kg`);
  }

  const labParts: string[] = [];
  if (quickData.creatininaMgDl.trim()) {
    labParts.push(`Creatinina ${quickData.creatininaMgDl.trim()} mg/dL`);
  }
  if (quickData.vfg.trim()) {
    labParts.push(`VFG ${quickData.vfg.trim()} mL/min`);
  }
  if (quickData.potasioMeqL.trim()) {
    labParts.push(`K+: ${quickData.potasioMeqL.trim()} mEq/L`);
  }
  if (quickData.hba1cPct.trim()) {
    labParts.push(`HbA1c ${quickData.hba1cPct.trim()}%`);
  }
  if (quickData.pa.trim()) {
    labParts.push(`PA: ${quickData.pa.trim()} mmHg`);
  }
  if (quickData.inr.trim()) {
    labParts.push(`INR: ${quickData.inr.trim()}`);
  }

  const lines: string[] = [];
  const summaryParts: string[] = [];
  if (demoParts.length > 0) summaryParts.push(demoParts.join(', '));
  if (labParts.length > 0) summaryParts.push(labParts.join(', '));

  if (summaryParts.length > 0) {
    lines.push(`Antecedentes clínicos complementarios: ${summaryParts.join('. ')}.`);
  }
  if (quickData.alergias.trim()) {
    lines.push(`Alergias/RAM previas: ${quickData.alergias.trim()}.`);
  }

  const header = lines.join('\n');
  const trimmedEvolution = evolutionText.trim();
  if (!trimmedEvolution) {
    return header;
  }

  return `${header}\n\n${trimmedEvolution}`;
}
