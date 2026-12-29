import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Pill } from 'lucide-react';
import { PerfilPacienteExtraido } from '../types';

interface PatientProfileSummaryProps {
  perfil: PerfilPacienteExtraido;
  includeMissingData: boolean;
  onToggleIncludeMissingData: () => void;
}

export const PatientProfileSummary: React.FC<PatientProfileSummaryProps> = ({
  perfil,
  includeMissingData,
  onToggleIncludeMissingData,
}) => {
  const {
    diagnosticos,
    medicamentos,
    totalMedicamentos,
    polimedicacion,
    parametros,
    cargaAnticolinergica,
    datosFaltantes,
  } = perfil;

  const [showMeds, setShowMeds] = useState(totalMedicamentos <= 10);

  const acbBadgeStyle =
    cargaAnticolinergica.puntajeTotal >= 3
      ? 'bg-red-50 text-red-800 border-red-200'
      : cargaAnticolinergica.puntajeTotal === 2
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-slate-100 text-slate-700 border-slate-200';

  const polyBadgeStyle =
    polimedicacion === 'Polimedicación excesiva (≥10)'
      ? 'bg-red-50 text-red-800 border-red-200'
      : polimedicacion === 'Polimedicación (≥5)'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-slate-100 text-slate-700 border-slate-200';

  const paramChips: { label: string; value: string; highlight?: 'danger' | 'warn' }[] = [];

  if (parametros.edad !== null || parametros.sexo !== null) {
    const parts = [
      parametros.edad !== null ? `${parametros.edad} años` : '',
      parametros.sexo === 'F' ? 'F' : parametros.sexo === 'M' ? 'M' : '',
    ].filter(Boolean);
    paramChips.push({ label: 'Paciente', value: parts.join(' · ') });
  }

  if (parametros.vfgEfectiva !== null) {
    const sourceTag =
      parametros.vfgDocumentada === null && parametros.vfgCkdEpi !== null
        ? ' (CKD-EPI 2021)'
        : '';
    const stageTag = parametros.estadioERC ? ` ${parametros.estadioERC}` : '';
    paramChips.push({
      label: 'VFG',
      value: `${parametros.vfgEfectiva} mL/min${stageTag}${sourceTag}`,
      highlight:
        parametros.vfgEfectiva < 30
          ? 'danger'
          : parametros.vfgEfectiva < 60
            ? 'warn'
            : undefined,
    });
  }

  if (parametros.crClCockcroftGault !== null) {
    paramChips.push({
      label: 'CrCl (CG)',
      value: `${parametros.crClCockcroftGault} mL/min`,
      highlight: parametros.crClCockcroftGault < 30 ? 'danger' : undefined,
    });
  }

  if (parametros.creatininaMgDl !== null) {
    paramChips.push({
      label: 'Crea',
      value: `${parametros.creatininaMgDl} mg/dL`,
    });
  }

  if (parametros.potasioMeqL !== null) {
    paramChips.push({
      label: 'K+',
      value: `${parametros.potasioMeqL} mEq/L`,
      highlight:
        parametros.potasioMeqL >= 5.5 || parametros.potasioMeqL < 3.0
          ? 'danger'
          : parametros.potasioMeqL >= 5.2 || parametros.potasioMeqL < 3.5
            ? 'warn'
            : undefined,
    });
  }

  if (parametros.hba1cPct !== null) {
    paramChips.push({
      label: 'HbA1c',
      value: `${parametros.hba1cPct}%`,
      highlight:
        parametros.hba1cPct < 6.5 || parametros.hba1cPct >= 9.0 ? 'warn' : undefined,
    });
  }

  if (parametros.pa !== null) {
    paramChips.push({
      label: 'PA',
      value: `${parametros.pa} mmHg`,
    });
  }

  if (parametros.inr !== null) {
    paramChips.push({
      label: 'INR',
      value: `${parametros.inr}`,
      highlight:
        parametros.inr >= 4.0 || parametros.inr < 1.8
          ? 'danger'
          : parametros.inr > 3.2
            ? 'warn'
            : undefined,
    });
  }

  if (parametros.qtcMs !== null) {
    paramChips.push({
      label: 'QTc',
      value: `${parametros.qtcMs} ms`,
      highlight:
        parametros.qtcMs >= 500
          ? 'danger'
          : parametros.qtcMs >= 470
            ? 'warn'
            : undefined,
    });
  }

  return (
    <section
      aria-label="Perfil farmacoterapéutico detectado"
      className="bg-white rounded-xl border border-slate-200 overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Pill size={15} className="text-teal-700 shrink-0" />
          <h2 className="font-display font-semibold text-slate-800 text-sm">
            Perfil farmacoterapéutico detectado
          </h2>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-medium font-mono tabular-nums ${polyBadgeStyle}`}
          >
            {totalMedicamentos} {totalMedicamentos === 1 ? 'fármaco' : 'fármacos'}
            {polimedicacion !== 'No' ? ` · ${polimedicacion}` : ''}
          </span>
        </div>

        {medicamentos.length > 0 && (
          <button
            type="button"
            onClick={() => setShowMeds((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded"
          >
            {showMeds ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            <span>{showMeds ? 'Ocultar receta leída' : 'Ver receta leída'}</span>
          </button>
        )}
      </div>

      <div className="px-5 py-4 space-y-3.5">
        {/* Clinical Parameters & ACB */}
        <div className="flex flex-wrap items-center gap-2">
          {paramChips.map((chip) => {
            const chipClass =
              chip.highlight === 'danger'
                ? 'bg-red-50 text-red-900 border-red-200'
                : chip.highlight === 'warn'
                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                  : 'bg-slate-50 text-slate-800 border-slate-200';
            return (
              <span
                key={chip.label}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs ${chipClass}`}
              >
                <span className="font-medium text-slate-500">{chip.label}</span>
                <span className="font-mono font-medium tabular-nums">{chip.value}</span>
              </span>
            );
          })}

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs ${acbBadgeStyle}`}
            title={
              cargaAnticolinergica.farmacosContribuyentes.length > 0
                ? cargaAnticolinergica.farmacosContribuyentes
                    .map((f) => `${f.nombre} (${f.puntaje})`)
                    .join(', ')
                : 'Sin fármacos anticolinérgicos catalogados'
            }
          >
            <span className="font-medium opacity-80">ACB</span>
            <span className="font-mono font-semibold tabular-nums">
              {cargaAnticolinergica.puntajeTotal}
            </span>
            <span className="font-medium">({cargaAnticolinergica.nivel})</span>
          </span>
        </div>

        {cargaAnticolinergica.farmacosContribuyentes.length > 0 && (
          <p className="text-[11px] text-slate-500">
            Carga anticolinérgica:{' '}
            {cargaAnticolinergica.farmacosContribuyentes
              .map((f) => `${f.nombre} (+${f.puntaje})`)
              .join(' · ')}
          </p>
        )}

        {/* Diagnoses */}
        {diagnosticos.length > 0 && (
          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-xs">
            <span className="font-medium text-slate-500">Diagnósticos:</span>
            <span className="text-slate-700">{diagnosticos.join(' · ')}</span>
          </div>
        )}

        {/* Extracted Medications */}
        {showMeds && medicamentos.length > 0 && (
          <div className="pt-2 border-t border-slate-100">
            <ul className="flex flex-wrap gap-1.5" aria-label="Fármacos detectados en la receta">
              {medicamentos.map((med, idx) => (
                <li
                  key={`${med.nombre}-${idx}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200/90 text-xs text-slate-800"
                >
                  <span className="font-medium">{med.nombre}</span>
                  {med.dosis && (
                    <span className="font-mono text-[11px] text-slate-500">{med.dosis}</span>
                  )}
                  {(med.acbScore ?? 0) >= 2 && (
                    <span className="px-1 py-0.2 rounded bg-amber-100 text-amber-900 font-mono text-[10px] font-semibold">
                      ACB {med.acbScore}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Missing Critical Data */}
        {datosFaltantes.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 space-y-2">
            <div className="flex items-start gap-2 text-xs text-amber-950">
              <AlertTriangle size={14} className="shrink-0 text-amber-600 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <p className="font-semibold">Datos faltantes sugeridos para completar evaluación</p>
                <ul className="list-disc pl-4 space-y-0.5 text-amber-900">
                  {datosFaltantes.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-amber-950 cursor-pointer select-none pl-5">
              <input
                type="checkbox"
                checked={includeMissingData}
                onChange={onToggleIncludeMissingData}
                className="h-3.5 w-3.5 rounded border-amber-400 text-teal-700 accent-teal-700 focus:ring-2 focus:ring-teal-600 cursor-pointer"
              />
              <span>Incluir exámenes sugeridos al copiar nota</span>
            </label>
          </div>
        )}
      </div>
    </section>
  );
};
