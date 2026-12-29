import { HallazgoClinico } from '../types';

function stripFormatting(raw: string): string {
  return raw
    .replace(/\*\*/g, '')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanPeriod(text: string): string {
  return text.replace(/\.+$/, '').trim();
}

function ensureSingleSentence(problem: string, suggestion?: string): string {
  const cleanProblem = cleanPeriod(stripFormatting(problem));
  if (!suggestion || !suggestion.trim()) {
    return cleanProblem ? `${cleanProblem}.` : '';
  }

  let cleanSug = cleanPeriod(stripFormatting(suggestion));
  // Remover prefijos redundantes si el modelo los incluyera
  cleanSug = cleanSug.replace(/^(recomendaci[oó]n|manejo|sugerencia|conducta)\s*:\s*/i, '').trim();

  if (!cleanSug) {
    return cleanProblem ? `${cleanProblem}.` : '';
  }

  if (/^se sugiere\b/i.test(cleanSug)) {
    const normalizedSug = 'Se sugiere' + cleanSug.slice(10);
    return `${cleanProblem}. ${normalizedSug}.`;
  }

  const lowerFirst = cleanSug.charAt(0).toLowerCase() + cleanSug.slice(1);
  return `${cleanProblem}. Se sugiere ${lowerFirst}.`;
}

export function normalizeDrugLabel(farmacos: string): string {
  return stripFormatting(farmacos)
    .replace(/\s*\+\s*/g, ' / ')
    .replace(/\s*\/\s*/g, ' / ')
    .replace(/\s+y\s+/gi, ' / ')
    .trim();
}

export function normalizeCategoryLabel(categoria: string, origen: HallazgoClinico['origen']): string {
  const clean = stripFormatting(categoria);
  if (!clean) return origen === 'Interacción' ? 'Interacción' : 'Seguridad';
  if (/beers|stopp/i.test(clean)) return 'Beers-STOPP';
  if (/renal|vfg|cle?ar?ance/i.test(clean)) return 'Ajuste renal';
  if (/interacci/i.test(clean)) return 'Interacción';
  return clean;
}

/**
 * Formatea un hallazgo clínico en 1 sola línea limpia, sin asteriscos ni comillas,
 * lista para pegar directamente en la ficha clínica:
 *
 * - Metformina / Ajuste renal: contraindicada con VFG 28 mL/min por riesgo de acidosis láctica. Se sugiere suspender y evaluar alternativa.
 * - Enalapril / Espironolactona (Interacción): riesgo de hiperkalemia grave en ERC. Se sugiere suspender espironolactona y controlar K+/Crea.
 */
export function formatSingleFinding(h: HallazgoClinico): string {
  const drugs = normalizeDrugLabel(h.farmacos);
  const category = normalizeCategoryLabel(h.categoria, h.origen);
  const detail = ensureSingleSentence(h.problema, h.sugerencia);

  const isInteraction = h.origen === 'Interacción' || category === 'Interacción';
  const header = isInteraction ? `${drugs} (Interacción)` : `${drugs} / ${category}`;

  return `- ${header}: ${detail}`;
}

/**
 * Genera el bloque plano completo para la ficha clínica usando únicamente
 * los hallazgos seleccionados por el profesional y, si se indica, los
 * antecedentes/exámenes sugeridos a controlar.
 */
export function formatClinicalNote(
  selectedFindings: HallazgoClinico[],
  missingDataToInclude?: string[]
): string {
  const lines: string[] = ['Revisión de Medicación'];

  if (selectedFindings.length === 0) {
    lines.push('- Sin hallazgos farmacoterapéuticos relevantes en los antecedentes revisados.');
  } else {
    selectedFindings.forEach((item) => {
      lines.push(formatSingleFinding(item));
    });
  }

  const cleanMissing = Array.isArray(missingDataToInclude)
    ? missingDataToInclude.map((item) => stripFormatting(item)).filter(Boolean)
    : [];

  if (cleanMissing.length > 0) {
    lines.push('');
    lines.push('Antecedentes sugeridos a controlar:');
    cleanMissing.forEach((item) => {
      lines.push(`- ${cleanPeriod(item)}.`);
    });
  }

  return lines.join('\n');
}
