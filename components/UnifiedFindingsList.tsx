import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  CategoriaClinica,
  ClasificacionPRM,
  HallazgoClinico,
  OrigenHallazgo,
  PrioridadClinica,
} from '../types';
import {
  formatSingleFinding,
  normalizeCategoryLabel,
  normalizeDrugLabel,
} from '../services/formatUtils';
import { copyTextToClipboard } from '../services/clipboardUtils';

export type FindingFilter = 'ALL' | 'Alta' | 'Moderada' | 'RenalBeers' | 'Interaccion';

interface UnifiedFindingsListProps {
  hallazgos: HallazgoClinico[];
  analysisVersion: number;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onSelectAll: () => void;
  onSelectHighModerate: () => void;
  onSelectNone: () => void;
  onUpdateFinding: (updated: HallazgoClinico) => void;
  onAddManualFinding: (finding: Omit<HallazgoClinico, 'id'>) => void;
  onDeleteFinding: (id: string) => void;
}

const PRIORITY_STYLES: Record<PrioridadClinica, { text: string; label: string }> = {
  Alta: { text: 'text-red-700', label: 'Prioridad Alta' },
  Moderada: { text: 'text-amber-700', label: 'Prioridad Moderada' },
  Baja: { text: 'text-slate-600', label: 'Prioridad Baja' },
};

const CATEGORY_OPTIONS: CategoriaClinica[] = [
  'Ajuste renal',
  'Beers/STOPP',
  'Interacción',
  'Seguridad',
  'Duplicidad',
  'Dosis',
  'Necesidad',
  'Efectividad',
];

const PRM_CLASS_OPTIONS: ClasificacionPRM[] = ['Seguridad', 'Necesidad', 'Efectividad'];

interface FindingFormState {
  farmacos: string;
  origen: OrigenHallazgo;
  categoria: string;
  prioridad: PrioridadClinica;
  problema: string;
  sugerencia: string;
  clasificacionPRM: '' | ClasificacionPRM;
  monitoreo: string;
}

const EMPTY_MANUAL_FORM: FindingFormState = {
  farmacos: '',
  origen: 'PRM',
  categoria: 'Seguridad',
  prioridad: 'Moderada',
  problema: '',
  sugerencia: '',
  clasificacionPRM: 'Seguridad',
  monitoreo: '',
};

function isRenalOrBeers(h: HallazgoClinico): boolean {
  const cat = normalizeCategoryLabel(h.categoria, h.origen);
  return cat === 'Ajuste renal' || cat === 'Beers-STOPP';
}

function isInteraction(h: HallazgoClinico): boolean {
  const cat = normalizeCategoryLabel(h.categoria, h.origen);
  return h.origen === 'Interacción' || cat === 'Interacción';
}

function hasClinicalDetail(h: HallazgoClinico): boolean {
  return Boolean(h.clasificacionPRM || h.criterioClinico || h.fundamento || h.monitoreo);
}

export const UnifiedFindingsList: React.FC<UnifiedFindingsListProps> = ({
  hallazgos,
  analysisVersion,
  selectedIds,
  onToggleSelect,
  onSelectAll,
  onSelectHighModerate,
  onSelectNone,
  onUpdateFinding,
  onAddManualFinding,
  onDeleteFinding,
}) => {
  const [filter, setFilter] = useState<FindingFilter>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<FindingFormState | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [manualDraft, setManualDraft] = useState<FindingFormState>(EMPTY_MANUAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  // Reset UI view state only when a new analysis arrives (not when QF edits/adds findings)
  useEffect(() => {
    setFilter('ALL');
    setExpandedIds(new Set());
    setEditingId(null);
    setEditDraft(null);
    setShowAddForm(false);
    setManualDraft(EMPTY_MANUAL_FORM);
    setFormError(null);
  }, [analysisVersion]);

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

  const handleToggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleStartEdit = (h: HallazgoClinico) => {
    setEditingId(h.id);
    setFormError(null);
    setEditDraft({
      farmacos: h.farmacos,
      origen: h.origen,
      categoria: h.categoria,
      prioridad: h.prioridad,
      problema: h.problema,
      sugerencia: h.sugerencia,
      clasificacionPRM: h.clasificacionPRM ?? '',
      monitoreo: h.monitoreo ?? '',
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditDraft(null);
    setFormError(null);
  };

  const handleSaveEdit = (original: HallazgoClinico) => {
    if (!editDraft) return;
    if (!editDraft.farmacos.trim() || !editDraft.problema.trim()) {
      setFormError('Indica al menos el fármaco y la descripción del problema.');
      return;
    }

    const updated: HallazgoClinico = {
      ...original,
      farmacos: editDraft.farmacos.trim(),
      origen: editDraft.origen,
      categoria: editDraft.categoria,
      prioridad: editDraft.prioridad,
      problema: editDraft.problema.trim(),
      sugerencia: editDraft.sugerencia.trim(),
      clasificacionPRM: editDraft.clasificacionPRM || undefined,
      monitoreo: editDraft.monitoreo.trim() || undefined,
    };
    onUpdateFinding(updated);
    setEditingId(null);
    setEditDraft(null);
    setFormError(null);
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualDraft.farmacos.trim() || !manualDraft.problema.trim()) {
      setFormError('Indica al menos el fármaco y la descripción del problema.');
      return;
    }

    onAddManualFinding({
      farmacos: manualDraft.farmacos.trim(),
      origen: manualDraft.origen,
      categoria: manualDraft.categoria,
      prioridad: manualDraft.prioridad,
      problema: manualDraft.problema.trim(),
      sugerencia: manualDraft.sugerencia.trim(),
      ...(manualDraft.clasificacionPRM ? { clasificacionPRM: manualDraft.clasificacionPRM } : {}),
      ...(manualDraft.monitoreo.trim() ? { monitoreo: manualDraft.monitoreo.trim() } : {}),
      esManual: true,
    });
    setManualDraft(EMPTY_MANUAL_FORM);
    setShowAddForm(false);
    setFormError(null);
  };

  const filterTabs: { key: FindingFilter; label: string; count: number }[] = [
    { key: 'ALL', label: 'Todos', count: counts.ALL },
    { key: 'Alta', label: 'Alta', count: counts.Alta },
    { key: 'Moderada', label: 'Moderada', count: counts.Moderada },
    { key: 'RenalBeers', label: 'Renal / Beers', count: counts.RenalBeers },
    { key: 'Interaccion', label: 'Interacciones', count: counts.Interaccion },
  ];

  const renderFormFields = (
    draft: FindingFormState,
    setDraft: (next: FindingFormState) => void,
    onEscape: () => void
  ) => {
    const previewFinding: HallazgoClinico = {
      id: 'preview',
      farmacos: draft.farmacos || 'Fármaco',
      origen: draft.origen,
      categoria: draft.categoria,
      prioridad: draft.prioridad,
      problema: draft.problema || 'Descripción del problema',
      sugerencia: draft.sugerencia,
    };

    return (
      <div
        className="space-y-3"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onEscape();
          }
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <label className="space-y-1 text-[11px] font-medium text-slate-600 lg:col-span-2">
            <span>Fármaco(s)</span>
            <input
              type="text"
              value={draft.farmacos}
              onChange={(e) => setDraft({ ...draft, farmacos: e.target.value })}
              placeholder="Ej: Metformina o Enalapril / Espironolactona"
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </label>

          <label className="space-y-1 text-[11px] font-medium text-slate-600">
            <span>Categoría</span>
            <select
              value={draft.categoria}
              onChange={(e) => {
                const cat = e.target.value;
                setDraft({
                  ...draft,
                  categoria: cat,
                  origen: cat === 'Interacción' ? 'Interacción' : draft.origen,
                });
              }}
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            >
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              {!CATEGORY_OPTIONS.includes(draft.categoria as CategoriaClinica) && (
                <option value={draft.categoria}>{draft.categoria}</option>
              )}
            </select>
          </label>

          <label className="space-y-1 text-[11px] font-medium text-slate-600">
            <span>Prioridad</span>
            <select
              value={draft.prioridad}
              onChange={(e) =>
                setDraft({ ...draft, prioridad: e.target.value as PrioridadClinica })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            >
              <option value="Alta">Alta</option>
              <option value="Moderada">Moderada</option>
              <option value="Baja">Baja</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="space-y-1 text-[11px] font-medium text-slate-600">
            <span>Problema objetivo</span>
            <input
              type="text"
              value={draft.problema}
              onChange={(e) => setDraft({ ...draft, problema: e.target.value })}
              placeholder="Ej: Contraindicada con VFG 28 mL/min"
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </label>

          <label className="space-y-1 text-[11px] font-medium text-slate-600">
            <span>Sugerencia (en infinitivo)</span>
            <input
              type="text"
              value={draft.sugerencia}
              onChange={(e) => setDraft({ ...draft, sugerencia: e.target.value })}
              placeholder="Ej: suspender y evaluar alternativa segura"
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="space-y-1 text-[11px] font-medium text-slate-600">
            <span>Tipo PRM</span>
            <select
              value={draft.clasificacionPRM}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  clasificacionPRM: e.target.value as '' | ClasificacionPRM,
                })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            >
              <option value="">Sin especificar</option>
              {PRM_CLASS_OPTIONS.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-[11px] font-medium text-slate-600 sm:col-span-2">
            <span>Monitoreo sugerido (opcional)</span>
            <input
              type="text"
              value={draft.monitoreo}
              onChange={(e) => setDraft({ ...draft, monitoreo: e.target.value })}
              placeholder="Ej: Controlar creatinina/VFG y K+ en 7–14 días"
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </label>
        </div>

        <div className="rounded-md bg-slate-100/90 border border-slate-200 px-3 py-2 text-[11px] text-slate-700 font-mono leading-relaxed">
          <span className="text-slate-500 mr-1.5">Vista ficha:</span>
          {formatSingleFinding(previewFinding)}
        </div>

        {formError && (
          <p className="text-xs font-medium text-red-700" role="alert">
            {formError}
          </p>
        )}
      </div>
    );
  };

  return (
    <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Toolbar: filters + quick selection controls + manual add */}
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

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          {hallazgos.length > 0 && (
            <div className="flex items-center gap-2.5">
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

          <button
            type="button"
            onClick={() => {
              setShowAddForm((prev) => !prev);
              setEditingId(null);
              setFormError(null);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:border-teal-600 hover:text-teal-800 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <Plus size={13} />
            <span>Hallazgo manual</span>
          </button>
        </div>
      </div>

      {/* Add Manual Finding Form */}
      {showAddForm && (
        <form
          onSubmit={handleSaveManual}
          className="px-5 py-4 border-b border-teal-200 bg-teal-50/40 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xs font-semibold text-teal-900">
              Agregar hallazgo manual del QF
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setFormError(null);
              }}
              className="text-slate-500 hover:text-slate-800 p-1 rounded"
              aria-label="Cerrar formulario"
            >
              <X size={14} />
            </button>
          </div>

          {renderFormFields(manualDraft, setManualDraft, () => {
            setShowAddForm(false);
            setFormError(null);
          })}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setFormError(null);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800"
            >
              Agregar hallazgo
            </button>
          </div>
        </form>
      )}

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
            const isExpanded = expandedIds.has(item.id);
            const isEditing = editingId === item.id && editDraft !== null;
            const drugs = normalizeDrugLabel(item.farmacos);
            const category = normalizeCategoryLabel(item.categoria, item.origen);
            const priorityMeta = PRIORITY_STYLES[item.prioridad];
            const oneLineText = formatSingleFinding(item);
            const detailOnly = oneLineText.includes(': ')
              ? oneLineText.slice(oneLineText.indexOf(': ') + 2)
              : oneLineText;
            const canExpand = hasClinicalDetail(item);

            if (isEditing && editDraft) {
              return (
                <li key={item.id} className="px-5 py-4 bg-slate-50/90 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-semibold text-slate-800">
                      Editando hallazgo: {drugs}
                    </span>
                  </div>
                  {renderFormFields(editDraft, setEditDraft, handleCancelEdit)}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(item)}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800"
                    >
                      Guardar cambios
                    </button>
                  </div>
                </li>
              );
            }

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
                      {item.esManual && (
                        <>
                          <span aria-hidden="true" className="text-slate-300 text-xs">
                            ·
                          </span>
                          <span className="text-[11px] font-semibold text-teal-700">
                            Manual
                          </span>
                        </>
                      )}
                    </div>

                    {/* Ultra-concise 1-line clinical finding */}
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {detailOnly}
                    </p>

                    {/* Expandable clinical support detail */}
                    {isExpanded && canExpand && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="mt-2.5 pt-2.5 border-t border-slate-200/80 space-y-1.5 text-xs text-slate-600 cursor-default"
                      >
                        {(item.clasificacionPRM || item.criterioClinico) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            {item.clasificacionPRM && (
                              <span>
                                <strong className="text-slate-700">PRM:</strong>{' '}
                                {item.clasificacionPRM}
                              </span>
                            )}
                            {item.criterioClinico && (
                              <span>
                                <strong className="text-slate-700">Criterio:</strong>{' '}
                                {item.criterioClinico}
                              </span>
                            )}
                          </div>
                        )}
                        {item.fundamento && (
                          <p>
                            <strong className="text-slate-700">Fundamento:</strong>{' '}
                            {item.fundamento}
                          </p>
                        )}
                        {item.monitoreo && (
                          <p>
                            <strong className="text-slate-700">Monitoreo:</strong>{' '}
                            {item.monitoreo}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Row Actions */}
                  <div className="shrink-0 flex items-center gap-1">
                    {canExpand && (
                      <button
                        type="button"
                        onClick={() => handleToggleExpand(item.id)}
                        title={isExpanded ? 'Ocultar respaldo clínico' : 'Ver respaldo clínico'}
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? 'Ocultar detalle' : 'Ver detalle'}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                      >
                        {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleStartEdit(item)}
                      title="Editar hallazgo"
                      aria-label={`Editar hallazgo de ${drugs}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                    >
                      <Pencil size={14} />
                    </button>

                    {item.esManual && (
                      <button
                        type="button"
                        onClick={() => onDeleteFinding(item.id)}
                        title="Eliminar hallazgo manual"
                        aria-label={`Eliminar hallazgo de ${drugs}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopySingle(item)}
                      title="Copiar esta línea en formato ficha"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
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
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
