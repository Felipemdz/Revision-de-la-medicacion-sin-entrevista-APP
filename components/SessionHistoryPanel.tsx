import React, { useMemo, useState } from 'react';
import {
  Check,
  ClipboardList,
  Copy,
  Download,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { SessionReviewEntry } from '../types';
import {
  buildSessionHistoryCsv,
  summarizeSessionHistory,
} from '../services/sessionHistoryUtils';
import { copyTextToClipboard } from '../services/clipboardUtils';

interface SessionHistoryPanelProps {
  entries: SessionReviewEntry[];
  onClose: () => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
}

export const SessionHistoryPanel: React.FC<SessionHistoryPanelProps> = ({
  entries,
  onClose,
  onDeleteEntry,
  onClearAll,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const stats = useMemo(() => summarizeSessionHistory(entries), [entries]);

  const handleExportCsv = () => {
    if (entries.length === 0) return;
    const csv = buildSessionHistoryCsv(entries);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Jornada_Revision_Medicacion_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyEntry = async (entry: SessionReviewEntry) => {
    const ok = await copyTextToClipboard(entry.notaClinica);
    if (!ok) return;
    setCopiedId(entry.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <section
      aria-label="Registro anonimizado de jornada"
      className="bg-white rounded-xl border border-slate-200 overflow-hidden"
    >
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ClipboardList size={16} className="text-teal-700 shrink-0" />
          <h2 className="font-display font-semibold text-slate-900 text-sm">
            Registro de jornada ({stats.totalRevisiones})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={entries.length === 0}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
              entries.length === 0
                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Download size={13} />
            <span>Exportar CSV</span>
          </button>

          {entries.length > 0 &&
            (confirmClear ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white whitespace-nowrap"
                >
                  Confirmar borrado
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap"
              >
                <Trash2 size={13} />
                <span>Borrar jornada</span>
              </button>
            ))}

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar registro de jornada"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="px-5 py-3 border-b border-slate-100 bg-teal-50/40 flex items-center gap-2 text-[11px] text-teal-900">
        <ShieldCheck size={13} className="shrink-0 text-teal-700" />
        <span>
          Solo se guarda resumen anonimizado en este navegador (sin evolución cruda ni datos identificatorios).
        </span>
      </div>

      {entries.length === 0 ? (
        <div className="px-5 py-8 text-center text-xs text-slate-500">
          Aún no hay revisiones registradas en esta jornada. Tras analizar un caso, usa{' '}
          <strong className="text-slate-700">Registrar en jornada</strong> para llevar conteo y exportar CSV.
        </div>
      ) : (
        <div className="p-5 space-y-4">
          {/* Quick stats */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 font-mono tabular-nums text-slate-800">
              {stats.totalHallazgos} hallazgos totales
            </span>
            <span className="px-2.5 py-1 rounded-md bg-red-50 border border-red-200 font-mono tabular-nums text-red-800">
              Alta: {stats.totalAlta}
            </span>
            <span className="px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 font-mono tabular-nums text-amber-800">
              Mod: {stats.totalModerada}
            </span>
            {stats.categoriasOrdenadas.slice(0, 4).map((cat) => (
              <span
                key={cat.categoria}
                className="px-2 py-1 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium"
              >
                {cat.categoria}: {cat.count}
              </span>
            ))}
          </div>

          {/* Entries list */}
          <ul className="divide-y divide-slate-200/80 border border-slate-200 rounded-lg overflow-hidden">
            {entries.map((entry) => {
              const dt = new Date(entry.timestamp);
              const timeLabel = Number.isNaN(dt.getTime())
                ? ''
                : dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              const demoParts = [
                entry.edad !== null ? `${entry.edad}a` : '',
                entry.sexo ?? '',
                `${entry.totalMedicamentos} fám.`,
                entry.vfgEfectiva !== null ? `VFG ${entry.vfgEfectiva}` : '',
              ].filter(Boolean);

              return (
                <li
                  key={entry.id}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-white hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono text-slate-500 tabular-nums">{timeLabel}</span>
                      <span className="font-medium text-slate-800">
                        {demoParts.join(' · ')}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-600">
                        ({entry.totalHallazgos} PRM: {entry.altaCount}A / {entry.moderadaCount}M /{' '}
                        {entry.bajaCount}B)
                      </span>
                    </div>
                    {entry.resumenRapido && (
                      <p className="text-xs text-slate-600 truncate max-w-2xl">
                        {entry.resumenRapido}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyEntry(entry)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-colors whitespace-nowrap"
                    >
                      {copiedId === entry.id ? (
                        <>
                          <Check size={12} className="text-emerald-600" />
                          <span className="text-emerald-700">Copiada</span>
                        </>
                      ) : (
                        <>
                          <Copy size={12} />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      aria-label="Eliminar registro"
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
};
