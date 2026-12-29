import React, { useEffect, useState } from 'react';
import { Check, Copy, CheckCircle2 } from 'lucide-react';
import { HallazgoClinico, PrioridadClinica } from '../types';
import {
  formatSingleFinding,
  normalizeCategoryLabel,
  normalizeDrugLabel,
} from '../services/formatUtils';
import { copyTextToClipboard } from '../services/clipboardUtils';

export type FindingFilter = 'ALL' | 'Alta' | 'Moderada' | 'RenalBeers' | 'Interaccion';

interface UnifiedFindingsListProps {
  hallazgos: HallazgoClinico[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onSelectAll: () => void;
  onSelectHighModerate: () => void;
  onSelectNone: () => void;
}

const PRIORITY_STYLES: Record<PrioridadClinica, { text: string; label: string }> = {
  Alta: { text: 'text-red-700', label: 'Prioridad Alta' },
  Moderada: { text: 'text-amber-700', label: 'Prioridad Moderada' },
  Baja: { text: 'text-slate-600', label: 'Prioridad Baja' },
};

function isRenalOrBeers(h: HallazgoClinico): boolean {
  const cat = normalizeCategoryLabel(h.categoria, h.origen);
  return cat === 'Ajuste renal' || cat === 'Beers-STOPP';
}

function isInteraction(h: HallazgoClinico): boolean {
  const cat = normalizeCategoryLabel(h.categoria, h.origen);
  return h.origen === 'Interacción' || cat === 'Interacción';
}

export const UnifiedFindingsList: React.FC<UnifiedFindingsListProps> = ({
  hallazgos,
  selectedIds,
  onToggleSelect,
  onSelectAll,
  onSelectHighModerate,
  onSelectNone,
}) => {
  const [filter, setFilter] = useState<FindingFilter>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setFilter('ALL');
  }, [hallazgos]);

  const counts = {
    ALL: hallazgos.length,
    Alta: hallazgos.filter((h) => h.prioridad === 'Alta').length,
    Moderada: hallazgos.filter((h) => h.prioridad === 'Moderada').length,
    RenalBeers: hallazgos.filter(isRenalOrBeers).length,
    Interaccion: hallazgos.filter(isInteraction).length,
  };

  const filtered = hallazgos.filter((h) => {
    if (filter === 'ALL') return true;
    if (filter === 'Alta') return h.prioridad === 'Alta';
    if (filter === 'Moderada') return h.prioridad === 'Moderada';
    if (filter === 'RenalBeers') return isRenalOrBeers(h);
    if (filter === 'Interaccion') return isInteraction(h);
    return true;
  });

  const handleCopySingle = async (h: HallazgoClinico) => {
    const line = formatSingleFinding(h);
    const ok = await copyTextToClipboard(line);
    if (!ok) return;
    setCopiedId(h.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const filterTabs: { key: FindingFilter; label: string; count: number }[] = [
    { key: 'ALL', label: 'Todos', count: counts.ALL },
    { key: 'Alta', label: 'Alta', count: counts.Alta },
    { key: 'Moderada', label: 'Moderada', count: counts.Moderada },
    { key: 'RenalBeers', label: 'Renal / Beers', count: counts.RenalBeers },
    { key: 'Interaccion', label: 'Interacciones', count: counts.Interaccion },
  ];

  return (
    <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Toolbar: filters + quick selection controls */}
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3">
        {/* Segmented Filter Control */}
        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 rounded-lg"
          role="tablist"
          aria-label="Filtrar hallazgos clínicos"
        >
          {filterTabs.map((tab) => {
            const isActive = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setFilter(tab.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}{' '}
                <span className="font-mono tabular-nums text-[11px] text-slate-500 ml-0.5">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Quick selection actions */}
        {hallazgos.length > 0 && (
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="text-slate-400">Selección:</span>
            <button
              type="button"
              onClick={onSelectAll}
              className="font-medium text-slate-700 hover:text-teal-700 underline-offset-4 hover:underline whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded"
            >
              Todos
            </button>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <button
              type="button"
              onClick={onSelectHighModerate}
              className="font-medium text-slate-700 hover:text-teal-700 underline-offset-4 hover:underline whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded"
            >
              Alta y Mod
            </button>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <button
              type="button"
              onClick={onSelectNone}
              className="font-medium text-slate-700 hover:text-slate-900 underline-offset-4 hover:underline whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded"
            >
              Ninguno
            </button>
          </div>
        )}
      </div>

      {/* Findings List Body */}
      {hallazgos.length === 0 ? (
        <div className="px-6 py-12 text-center flex flex-col items-center gap-2">
          <CheckCircle2 size={28} className="text-emerald-600" />
          <p className="font-display font-semibold text-slate-900 text-base">
            Sin hallazgos farmacoterapéuticos relevantes
          </p>
          <p className="text-sm text-slate-600 max-w-lg">
            No se detectaron PRM, desajustes renales, criterios Beers/STOPP ni interacciones clínicamente significativas en los antecedentes revisados.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="px-6 py-10 text-center space-y-2">
          <p className="text-sm text-slate-600">
            No hay hallazgos en el filtro seleccionado.
          </p>
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className="text-xs font-semibold text-teal-700 hover:text-teal-800 underline underline-offset-4"
          >
            Ver los {hallazgos.length} hallazgos
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200/80" role="list">
          {filtered.map((item) => {
            const isSelected = selectedIds.has(item.id);
            const drugs = normalizeDrugLabel(item.farmacos);
            const category = normalizeCategoryLabel(item.categoria, item.origen);
            const priorityMeta = PRIORITY_STYLES[item.prioridad];
            const oneLineText = formatSingleFinding(item);
            const detailOnly = oneLineText.includes(': ')
              ? oneLineText.slice(oneLineText.indexOf(': ') + 2)
              : oneLineText;

            return (
              <li
                key={item.id}
                className={`px-5 py-4 transition-colors duration-150 ${
                  isSelected ? 'bg-white hover:bg-slate-50/70' : 'bg-slate-50/50 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  {/* Selection Checkbox */}
                  <label className="pt-0.5 flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleSelect(item.id)}
                      aria-label={`Incluir hallazgo de ${drugs} al copiar`}
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 accent-teal-700 focus:ring-2 focus:ring-teal-600 focus:ring-offset-1 cursor-pointer"
                    />
                  </label>

                  {/* Finding Content */}
                  <div
                    onClick={() => {
                      if (window.getSelection()?.toString().trim()) return;
                      onToggleSelect(item.id);
                    }}
                    className={`flex-1 min-w-0 cursor-pointer select-text transition-opacity duration-150 ${
                      isSelected ? 'opacity-100' : 'opacity-55'
                    }`}
                  >
                    {/* Header metadata line: zero-pill unboxed typography */}
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mb-1">
                      <span className="font-display font-semibold text-slate-900 text-sm tracking-tight">
                        {drugs}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 text-xs">
                        /
                      </span>
                      <span className="text-xs font-medium text-slate-700">
                        {category}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 text-xs">
                        ·
                      </span>
                      <span className={`text-xs font-semibold ${priorityMeta.text}`}>
                        {priorityMeta.label}
                      </span>
                    </div>

                    {/* Ultra-concise 1-line clinical finding */}
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {detailOnly}
                    </p>
                  </div>

                  {/* Single-line copy affordance */}
                  <button
                    type="button"
                    onClick={() => handleCopySingle(item)}
                    title="Copiar esta línea en formato ficha"
                    className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check size={14} className="text-emerald-600" />
                        <span className="text-emerald-700">Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        <span className="hidden sm:inline">Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
