import { jsPDF } from 'jspdf';
import {
  ClinicalNoteFormat,
  HallazgoClinico,
  PerfilPacienteExtraido,
  PrioridadClinica,
} from '../types';
import {
  FORMAT_LABELS,
  formatSingleFinding,
  normalizeCategoryLabel,
  normalizeDrugLabel,
} from './formatUtils';

/**
 * Reemplaza caracteres Unicode que las fuentes estándar de jsPDF (WinAnsi/Latin-1)
 * corrompen al renderizar, conservando acentos y ñ del español.
 */
export function sanitizeForPdf(text: string): string {
  return text
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/[–—]/g, '-')
    .replace(/→/g, '->')
    .replace(/·/g, '|')
    .replace(/•/g, '-')
    .replace(/[µμ]/g, 'u')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\u00A0/g, ' ');
}

export interface DownloadClinicalPdfParams {
  format: ClinicalNoteFormat;
  resumenRapido: string;
  selectedFindings: HallazgoClinico[];
  perfilPaciente?: PerfilPacienteExtraido;
  missingDataToInclude?: string[];
}

const PRIORITY_RGB: Record<PrioridadClinica, [number, number, number]> = {
  Alta: [185, 28, 28],
  Moderada: [180, 83, 9],
  Baja: [71, 85, 105],
};

function buildProfileParameterLines(perfil: PerfilPacienteExtraido): string[] {
  const p = perfil.parametros;
  const parts: string[] = [];
  if (p.edad !== null || p.sexo !== null) {
    const demo = [
      p.edad !== null ? `${p.edad} años` : '',
      p.sexo === 'F' ? 'F' : p.sexo === 'M' ? 'M' : '',
    ]
      .filter(Boolean)
      .join(' | ');
    parts.push(`Paciente: ${demo}`);
  }
  if (p.vfgEfectiva !== null) {
    const stage = p.estadioERC ? ` ${p.estadioERC}` : '';
    const src = p.vfgDocumentada === null && p.vfgCkdEpi !== null ? ' (CKD-EPI 2021)' : '';
    parts.push(`VFG: ${p.vfgEfectiva} mL/min${stage}${src}`);
  }
  if (p.crClCockcroftGault !== null) parts.push(`CrCl (CG): ${p.crClCockcroftGault} mL/min`);
  if (p.creatininaMgDl !== null) parts.push(`Crea: ${p.creatininaMgDl} mg/dL`);
  if (p.potasioMeqL !== null) parts.push(`K+: ${p.potasioMeqL} mEq/L`);
  if (p.hba1cPct !== null) parts.push(`HbA1c: ${p.hba1cPct}%`);
  if (p.pa !== null) parts.push(`PA: ${p.pa} mmHg`);
  if (p.inr !== null) parts.push(`INR: ${p.inr}`);
  if (p.qtcMs !== null) parts.push(`QTc: ${p.qtcMs} ms`);
  parts.push(`ACB: ${perfil.cargaAnticolinergica.puntajeTotal} (${perfil.cargaAnticolinergica.nivel})`);
  parts.push(`Fármacos: ${perfil.totalMedicamentos} (${perfil.polimedicacion})`);

  return [parts.join('  |  ')];
}

export function downloadClinicalPdf({
  format,
  resumenRapido,
  selectedFindings,
  perfilPaciente,
  missingDataToInclude,
}: DownloadClinicalPdfParams): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  const ensureSpace = (neededMm: number, currentY: number): number => {
    if (currentY + neededMm > pageHeight - 20) {
      doc.addPage();
      return 18;
    }
    return currentY;
  };

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 27, 'F');
  doc.setFillColor(15, 118, 110);
  doc.rect(0, 27, pageWidth, 1.5, 'F');

  doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(255, 255, 255);
  doc.text(sanitizeForPdf('REVISIÓN DE MEDICACIÓN SIN ENTREVISTA (APS)'), margin, 13);

  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(203, 213, 225);
  const subtitle = `Fecha: ${new Date().toLocaleString()}   |   Formato: ${FORMAT_LABELS[format]}`;
  doc.text(sanitizeForPdf(subtitle), margin, 21);

  let y = 36;

  // Quick summary
  if (resumenRapido && resumenRapido.trim()) {
    doc.setFont('helvetica', 'bold').setFontSize(9.5).setTextColor(15, 23, 42);
    const sumLines = doc.splitTextToSize(sanitizeForPdf(resumenRapido.trim()), contentWidth);
    doc.text(sumLines, margin, y);
    y += sumLines.length * 4.6 + 4;
  }

  // Patient profile box
  if (perfilPaciente) {
    const paramLines = doc.splitTextToSize(
      sanitizeForPdf(buildProfileParameterLines(perfilPaciente).join('\n')),
      contentWidth - 6
    );
    const diagText =
      perfilPaciente.diagnosticos.length > 0
        ? `Diagnósticos: ${perfilPaciente.diagnosticos.join(' | ')}`
        : '';
    const diagLines = diagText
      ? doc.splitTextToSize(sanitizeForPdf(diagText), contentWidth - 6)
      : [];
    const medsText =
      perfilPaciente.medicamentos.length > 0
        ? `Fármacos revisados: ${perfilPaciente.medicamentos
            .map((m) => (m.dosis ? `${m.nombre} ${m.dosis}` : m.nombre))
            .join(', ')}`
        : '';
    const medsLines = medsText
      ? doc.splitTextToSize(sanitizeForPdf(medsText), contentWidth - 6)
      : [];

    const boxHeight =
      10 +
      paramLines.length * 4.2 +
      (diagLines.length > 0 ? diagLines.length * 4 + 2 : 0) +
      (medsLines.length > 0 ? medsLines.length * 3.8 + 2 : 0);

    y = ensureSpace(boxHeight + 4, y);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y - 4, contentWidth, boxHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(15, 118, 110);
    doc.text(sanitizeForPdf('PERFIL FARMACOTERAPÉUTICO DETECTADO'), margin + 3, y + 1);
    y += 5.5;

    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(30, 41, 59);
    doc.text(paramLines, margin + 3, y);
    y += paramLines.length * 4.2;

    if (diagLines.length > 0) {
      y += 1.5;
      doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(51, 65, 85);
      doc.text(diagLines, margin + 3, y);
      y += diagLines.length * 4;
    }

    if (medsLines.length > 0) {
      y += 1.5;
      doc.setFont('helvetica', 'normal').setFontSize(7.8).setTextColor(71, 85, 105);
      doc.text(medsLines, margin + 3, y);
      y += medsLines.length * 3.8;
    }

    y += 6;
  }

  // Findings section
  y = ensureSpace(14, y);
  doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(15, 23, 42);
  doc.text(
    sanitizeForPdf(`HALLAZGOS SELECCIONADOS (${selectedFindings.length})`),
    margin,
    y
  );
  y += 2;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  if (selectedFindings.length === 0) {
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(51, 65, 85);
    doc.text(
      sanitizeForPdf(
        'Sin hallazgos farmacoterapéuticos relevantes en los antecedentes revisados.'
      ),
      margin,
      y
    );
    y += 8;
  } else {
    for (const item of selectedFindings) {
      const drugs = normalizeDrugLabel(item.farmacos);
      const category = normalizeCategoryLabel(item.categoria, item.origen);
      const headerParts = [
        `${drugs} / ${category}`,
        `Prioridad ${item.prioridad}`,
      ];
      if (item.clasificacionPRM) headerParts.push(`PRM: ${item.clasificacionPRM}`);
      if (item.criterioClinico) headerParts.push(item.criterioClinico);
      const headerText = sanitizeForPdf(headerParts.join('  |  '));

      const oneLine = formatSingleFinding(item);
      const detailOnly = oneLine.includes(': ')
        ? oneLine.slice(oneLine.indexOf(': ') + 2)
        : oneLine;
      const bodyLines = doc.splitTextToSize(sanitizeForPdf(detailOnly), contentWidth - 7);
      const monLines =
        item.monitoreo && item.monitoreo.trim()
          ? doc.splitTextToSize(
              sanitizeForPdf(`Monitoreo: ${item.monitoreo.trim()}`),
              contentWidth - 7
            )
          : [];

      const blockHeight = 6 + bodyLines.length * 4.2 + (monLines.length > 0 ? monLines.length * 3.8 + 1.5 : 0);
      y = ensureSpace(blockHeight + 4, y);

      const [r, g, b] = PRIORITY_RGB[item.prioridad];
      doc.setFillColor(r, g, b);
      doc.rect(margin, y - 3, 1.4, blockHeight - 1, 'F');

      doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(r, g, b);
      doc.text(headerText, margin + 4.5, y);
      y += 4.5;

      doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(30, 41, 59);
      doc.text(bodyLines, margin + 4.5, y);
      y += bodyLines.length * 4.2;

      if (monLines.length > 0) {
        y += 1;
        doc.setFont('helvetica', 'italic').setFontSize(8).setTextColor(71, 85, 105);
        doc.text(monLines, margin + 4.5, y);
        y += monLines.length * 3.8;
      }

      y += 4.5;
    }
  }

  // Optional missing controls section
  const cleanMissing = Array.isArray(missingDataToInclude)
    ? missingDataToInclude.map((m) => m.trim()).filter(Boolean)
    : [];

  if (cleanMissing.length > 0) {
    y = ensureSpace(16 + cleanMissing.length * 4.5, y);
    y += 2;
    doc.setFont('helvetica', 'bold').setFontSize(9.5).setTextColor(146, 64, 14);
    doc.text(sanitizeForPdf('ANTECEDENTES SUGERIDOS A CONTROLAR'), margin, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal').setFontSize(8.8).setTextColor(51, 65, 85);
    for (const m of cleanMissing) {
      const mLines = doc.splitTextToSize(sanitizeForPdf(`- ${m}`), contentWidth - 4);
      y = ensureSpace(mLines.length * 4.2, y);
      doc.text(mLines, margin + 2, y);
      y += mLines.length * 4.2;
    }
    y += 4;
  }

  // Pharmacist validation footer block
  y = ensureSpace(24, y + 6);
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, margin + 78, y);
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(51, 65, 85);
  doc.text(sanitizeForPdf('Químico Farmacéutico / Timbre y firma'), margin, y + 4.5);

  doc.setFont('helvetica', 'italic').setFontSize(7.5).setTextColor(100, 116, 139);
  doc.text(
    sanitizeForPdf(
      'Herramienta de apoyo técnico basada en antecedentes documentados sin entrevista; validar siempre según criterio clínico.'
    ),
    margin,
    y + 11
  );

  // Page numbers on all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(100, 116, 139);
    doc.text(
      sanitizeForPdf('Farmacia Clínica APS | Revisión de Medicación sin Entrevista'),
      margin,
      pageHeight - 8.5
    );
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - margin, pageHeight - 8.5, {
      align: 'right',
    });
  }

  doc.save(`Revision_Medicacion_${new Date().toISOString().slice(0, 10)}.pdf`);
}
