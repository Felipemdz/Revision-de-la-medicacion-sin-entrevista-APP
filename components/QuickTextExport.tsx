import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { copyTextToClipboard } from '../services/clipboardUtils';

interface QuickTextExportProps {
  text: string;
  selectedCount: number;
  formatLabel?: string;
}

export const QuickTextExport: React.FC<QuickTextExportProps> = ({
  text,
  selectedCount,
  formatLabel,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="bg-slate-900 text-slate-100 rounded-xl border border-slate-800 overflow-hidden">
      <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
          <span className="font-display font-semibold text-white">
            Vista previa para ficha clínica
          </span>
          {formatLabel && (
            <>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="font-medium text-teal-300">{formatLabel}</span>
            </>
          )}
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-400">
            {selectedCount} {selectedCount === 1 ? 'hallazgo' : 'hallazgos'}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
            copied
              ? 'bg-emerald-600 text-white'
              : 'bg-teal-700 hover:bg-teal-600 text-white'
          }`}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? 'Copiado' : 'Copiar texto'}</span>
        </button>
      </div>
      <pre className="p-5 font-mono text-xs text-slate-200 leading-relaxed overflow-x-auto whitespace-pre-wrap selection:bg-teal-600 selection:text-white">
        {text}
      </pre>
    </section>
  );
};
