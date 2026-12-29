import { ClinicalNoteFormat, HallazgoClinico, PerfilPacienteExtraido } from '../types';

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

function buildObjectiveSummaryLine(perfil?: PerfilPacienteExtraido): string {
  if (!perfil) return 'Según evolución médica y receta revisadas en ficha.';

  const parts: string[] = [];
  const p = perfil.parametros;

  if (p.edad !== null || p.sexo !== null) {
    const demo = [
      p.edad !== null ? `${p.edad} años` : '',
      p.sexo === 'F' ? 'sexo femenino' : p.sexo === 'M' ? 'sexo masculino' : '',
    ]
      .filter(Boolean)
      .join(', ');
    parts.push(`Paciente ${demo}`);
  }

  if (perfil.diagnosticos.length > 0) {
    parts.push(`Dx: ${perfil.diagnosticos.join(', ')}`);
  }

  parts.push(`${perfil.totalMedicamentos} fármacos vigentes`);

  if (p.vfgEfectiva !== null) {
    const stage = p.estadioERC ? ` (${p.estadioERC})` : '';
    const src = p.vfgDocumentada === null && p.vfgCkdEpi !== null ? ' CKD-EPI 2021' : '';
    parts.push(`VFG ${p.vfgEfectiva} mL/min${stage}${src}`);
  }
  if (p.creatininaMgDl !== null) parts.push(`Crea ${p.creatininaMgDl} mg/dL`);
  if (p.potasioMeqL !== null) parts.push(`K+ ${p.potasioMeqL} mEq/L`);
  if (p.hba1cPct !== null) parts.push(`HbA1c ${p.hba1cPct}%`);
  if (p.pa !== null) parts.push(`PA ${p.pa} mmHg`);
  if (p.inr !== null) parts.push(`INR ${p.inr}`);
  if (p.qtcMs !== null) parts.push(`QTc ${p.qtcMs} ms`);
  parts.push(`ACB ${perfil.cargaAnticolinergica.puntajeTotal} (${perfil.cargaAnticolinergica.nivel})`);

  return `${parts.join('; ')}.`;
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

export interface FormatClinicalOutputOptions {
  format: ClinicalNoteFormat;
  selectedFindings: HallazgoClinico[];
  resumenRapido?: string;
  perfilPaciente?: PerfilPacienteExtraido;
  missingDataToInclude?: string[];
}

export const FORMAT_LABELS: Record<ClinicalNoteFormat, string> = {
  sismaule: 'SISMAULE (1 línea)',
  soap: 'SOAP farmacéutico',
  interconsulta: 'Interconsulta médica',
};

/**
 * Formatea la salida clínica según el formato seleccionado por el QF:
 * - sismaule: nota plana ultra-resumida (1 línea por hallazgo)
 * - soap: estructura O / A / P farmacéutica
 * - interconsulta: sugerencia priorizada al médico tratante
 */
export function formatClinicalOutput({
  format,
  selectedFindings,
  resumenRapido,
  perfilPaciente,
  missingDataToInclude,
}: FormatClinicalOutputOptions): string {
  if (format === 'sismaule') {
    return formatClinicalNote(selectedFindings, missingDataToInclude);
  }

  const cleanMissing = Array.isArray(missingDataToInclude)
    ? missingDataToInclude.map((item) => stripFormatting(item)).filter(Boolean)
    : [];

  if (format === 'soap') {
    const lines: string[] = ['Revisión de Medicación sin Entrevista (SOAP)'];
    lines.push('');
    lines.push(`O (Datos objetivos): ${buildObjectiveSummaryLine(perfilPaciente)}`);
    lines.push('');
    lines.push('A (Evaluación farmacoterapéutica):');
    if (resumenRapido && resumenRapido.trim()) {
      lines.push(`- Síntesis: ${cleanPeriod(stripFormatting(resumenRapido))}.`);
    }
    if (selectedFindings.length === 0) {
      lines.push('- Sin hallazgos farmacoterapéuticos relevantes en los antecedentes revisados.');
    } else {
      selectedFindings.forEach((item) => {
        const drugs = normalizeDrugLabel(item.farmacos);
        const category = normalizeCategoryLabel(item.categoria, item.origen);
        const header = item.origen === 'Interacción' || category === 'Interacción'
          ? `${drugs} (Interacción)`
          : `${drugs} / ${category}`;
        const problem = cleanPeriod(stripFormatting(item.problema));
        lines.push(`- [${item.prioridad}] ${header}: ${problem}.`);
      });
    }

    lines.push('');
    lines.push('P (Plan farmacéutico):');
    if (selectedFindings.length === 0) {
      lines.push('- Mantener esquema vigente y seguimiento habitual en control crónico.');
    } else {
      selectedFindings.forEach((item) => {
        const drugs = normalizeDrugLabel(item.farmacos);
        const sug = cleanPeriod(
          stripFormatting(item.sugerencia || '').replace(
            /^(recomendaci[oó]n|manejo|sugerencia|conducta)\s*:\s*/i,
            ''
          )
        );
        const cleanSug = sug
          ? /^se sugiere\b/i.test(sug)
            ? 'Se sugiere' + sug.slice(10)
            : `Se sugiere ${sug.charAt(0).toLowerCase()}${sug.slice(1)}`
          : 'Se sugiere evaluar conducta terapéutica según criterio clínico';
        const mon = item.monitoreo?.trim()
          ? ` Monitoreo: ${cleanPeriod(stripFormatting(item.monitoreo))}.`
          : '';
        lines.push(`- ${drugs}: ${cleanSug}.${mon}`);
      });
    }

    if (cleanMissing.length > 0) {
      lines.push('');
      lines.push('Antecedentes sugeridos a controlar:');
      cleanMissing.forEach((item) => {
        lines.push(`- ${cleanPeriod(item)}.`);
      });
    }

    return lines.join('\n');
  }

  // Formato 'interconsulta'
  const lines: string[] = [
    'Sugerencia Farmacoterapéutica — Revisión de Medicación sin Entrevista (APS)',
  ];
  if (perfilPaciente) {
    lines.push(`Antecedentes revisados: ${buildObjectiveSummaryLine(perfilPaciente)}`);
  }
  lines.push('');

  if (selectedFindings.length === 0) {
    lines.push('- Sin hallazgos farmacoterapéuticos relevantes en los antecedentes revisados.');
  } else {
    const groups: { label: string; items: HallazgoClinico[] }[] = [
      { label: 'Prioridad Alta', items: selectedFindings.filter((h) => h.prioridad === 'Alta') },
      { label: 'Prioridad Moderada', items: selectedFindings.filter((h) => h.prioridad === 'Moderada') },
      { label: 'Prioridad Baja', items: selectedFindings.filter((h) => h.prioridad === 'Baja') },
    ];

    groups.forEach((group) => {
      if (group.items.length === 0) return;
      lines.push(`${group.label}:`);
      group.items.forEach((item) => {
        lines.push(formatSingleFinding(item));
        if (item.monitoreo && item.monitoreo.trim()) {
          lines.push(`  Monitoreo: ${cleanPeriod(stripFormatting(item.monitoreo))}.`);
        }
      });
      lines.push('');
    });
  }

  if (cleanMissing.length > 0) {
    lines.push('Antecedentes sugeridos a controlar:');
    cleanMissing.forEach((item) => {
      lines.push(`- ${cleanPeriod(item)}.`);
    });
    lines.push('');
  }

  lines.push(
    'Nota: Revisión efectuada sin entrevista clínica utilizando únicamente datos documentados en ficha; validar según criterio médico.'
  );

  return lines.join('\n');
}
