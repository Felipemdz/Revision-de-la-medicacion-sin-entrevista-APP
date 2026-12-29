import React, { useMemo, useState } from 'react';
import { Calculator, ChevronDown, ChevronUp, Eraser } from 'lucide-react';
import { QuickClinicalData } from '../types';
import {
  countFilledQuickFields,
  EMPTY_QUICK_CLINICAL_DATA,
} from '../services/clinicalInputUtils';
import {
  calculateCkdEpi2021,
  calculateCockcroftGault,
  classifyErcStage,
} from '../services/clinicalRules';

interface QuickClinicalInputsProps {
  value: QuickClinicalData;
  onChange: (next: QuickClinicalData) => void;
}

function parseOptionalNumber(raw: string): number | null {
  const clean = raw.trim().replace(',', '.');
  if (!clean) return null;
  const num = Number(clean);
  return Number.isFinite(num) ? num : null;
}

export const QuickClinicalInputs: React.FC<QuickClinicalInputsProps> = ({
  value,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const filledCount = useMemo(() => countFilledQuickFields(value), [value]);

  const liveRenal = useMemo(() => {
    const edad = parseOptionalNumber(value.edad);
    const crea = parseOptionalNumber(value.creatininaMgDl);
    const peso = parseOptionalNumber(value.pesoKg);
    const sexo = value.sexo;

    if (
      edad === null ||
      crea === null ||
      !sexo ||
      edad < 1 ||
      edad > 120 ||
      crea < 0.2 ||
      crea > 20
    ) {
      return null;
    }

    const vfg = calculateCkdEpi2021(crea, edad, sexo);
    const estadio = classifyErcStage(vfg);
    const crcl =
      peso !== null && peso >= 20 && peso <= 250
        ? calculateCockcroftGault(crea, edad, sexo, peso)
        : null;

    return { vfg, estadio, crcl };
  }, [value.edad, value.creatininaMgDl, value.pesoKg, value.sexo]);

  const updateField = <K extends keyof QuickClinicalData>(
    key: K,
    val: QuickClinicalData[K]
  ) => {
    onChange({ ...value, [key]: val });
  };

  const renalToneClass =
    liveRenal && liveRenal.vfg < 30
      ? 'bg-red-50 text-red-900 border-red-200'
      : liveRenal && liveRenal.vfg < 60
        ? 'bg-amber-50 text-amber-900 border-amber-200'
        : 'bg-teal-50 text-teal-900 border-teal-200';

  return (
    <div className="mt-3 pt-3 border-t border-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded py-0.5"
        >
          {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          <span>+ Datos rápidos (Edad, Crea/VFG, K+, Alergias)</span>
          {filledCount > 0 && (
            <span className="ml-1 inline-flex items-center px-1.5 py-0.2 rounded-full bg-teal-100 text-teal-800 font-mono text-[10px] font-semibold tabular-nums">
              {filledCount}
            </span>
          )}
        </button>

        {filledCount > 0 && (
          <button
            type="button"
            onClick={() => onChange(EMPTY_QUICK_CLINICAL_DATA)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-red-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded"
          >
            <Eraser size={12} />
            <span>Limpiar datos</span>
          </button>
        )}
      </div>

      {isOpen && (
        <div className="mt-3 rounded-lg bg-slate-50/80 border border-slate-200/90 p-3.5 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <label className="space-y-1 text-[11px] text-slate-600 font-medium">
              <span>Edad (años)</span>
              <input
                type="text"
                inputMode="numeric"
                value={value.edad}
                onChange={(e) => updateField('edad', e.target.value)}
                placeholder="Ej: 76"
                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-mono focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </label>

            <label className="space-y-1 text-[11px] text-slate-600 font-medium">
              <span>Sexo</span>
              <select
                value={value.sexo}
                onChange={(e) => updateField('sexo', e.target.value as '' | 'F' | 'M')}
                className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="">—</option>
                <option value="F">Femenino</option>
                <option value="M">Masculino</option>
              </select>
            </label>

            <label className="space-y-1 text-[11px] text-slate-600 font-medium">
              <span>Peso (kg)</span>
              <input
                type="text"
                inputMode="decimal"
                value={value.pesoKg}
                onChange={(e) => updateField('pesoKg', e.target.value)}
                placeholder="Ej: 68"
                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-mono focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </label>

            <label className="space-y-1 text-[11px] text-slate-600 font-medium">
              <span>Creatinina (mg/dL)</span>
              <input
                type="text"
                inputMode="decimal"
                value={value.creatininaMgDl}
                onChange={(e) => updateField('creatininaMgDl', e.target.value)}
                placeholder="Ej: 1.4"
                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-mono focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </label>

            <label className="space-y-1 text-[11px] text-slate-600 font-medium">
              <span>VFG (mL/min)</span>
              <input
                type="text"
                inputMode="numeric"
                value={value.vfg}
                onChange={(e) => updateField('vfg', e.target.value)}
                placeholder="Opcional"
                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-mono focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </label>

            <label className="space-y-1 text-[11px] text-slate-600 font-medium">
              <span>K+ (mEq/L)</span>
              <input
                type="text"
                inputMode="decimal"
                value={value.potasioMeqL}
                onChange={(e) => updateField('potasioMeqL', e.target.value)}
                placeholder="Ej: 4.8"
                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-mono focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </label>

            <label className="space-y-1 text-[11px] text-slate-600 font-medium">
              <span>HbA1c (%)</span>
              <input
                type="text"
                inputMode="decimal"
                value={value.hba1cPct}
                onChange={(e) => updateField('hba1cPct', e.target.value)}
                placeholder="Ej: 7.4"
                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-mono focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </label>

            <label className="space-y-1 text-[11px] text-slate-600 font-medium">
              <span>PA (mmHg)</span>
              <input
                type="text"
                value={value.pa}
                onChange={(e) => updateField('pa', e.target.value)}
                placeholder="Ej: 140/85"
                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-mono focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </label>

            <label className="space-y-1 text-[11px] text-slate-600 font-medium">
              <span>INR</span>
              <input
                type="text"
                inputMode="decimal"
                value={value.inr}
                onChange={(e) => updateField('inr', e.target.value)}
                placeholder="Ej: 2.5"
                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-mono focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </label>

            <label className="space-y-1 text-[11px] text-slate-600 font-medium col-span-2 sm:col-span-3 lg:col-span-5">
              <span>Alergias / RAM previas</span>
              <input
                type="text"
                value={value.alergias}
                onChange={(e) => updateField('alergias', e.target.value)}
                placeholder="Ej: Penicilina, AINEs, tos por enalapril..."
                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </label>
          </div>

          {liveRenal && (
            <div
              className={`inline-flex flex-wrap items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium ${renalToneClass}`}
            >
              <Calculator size={13} className="shrink-0" />
              <span className="font-mono tabular-nums">
                VFG estimada CKD-EPI 2021: <strong>{liveRenal.vfg} mL/min</strong> (Estadio{' '}
                {liveRenal.estadio})
              </span>
              {liveRenal.crcl !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    CrCl Cockcroft-Gault: <strong>{liveRenal.crcl} mL/min</strong>
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
