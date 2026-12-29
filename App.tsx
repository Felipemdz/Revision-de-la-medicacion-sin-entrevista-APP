import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Clipboard,
  ClipboardList,
  Copy,
  Download,
  Loader2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { detectPRMAndInteractions } from './services/geminiService';
import { FORMAT_LABELS, formatClinicalOutput } from './services/formatUtils';
import { downloadClinicalPdf } from './services/pdfExport';
import { copyTextToClipboard } from './services/clipboardUtils';
import {
  createSessionEntry,
  loadSessionHistory,
  saveSessionHistory,
} from './services/sessionHistoryUtils';
import {
  anonymizeClinicalText,
  detectSensitiveData,
  formatSensitiveSummary,
} from './services/privacyUtils';
import {
  composeEvolutionWithQuickData,
  EMPTY_QUICK_CLINICAL_DATA,
} from './services/clinicalInputUtils';
import {
  ClinicalNoteFormat,
  HallazgoClinico,
  PrioridadClinica,
  ProcessingState,
  QuickClinicalData,
  SessionReviewEntry,
} from './types';
import { UnifiedFindingsList } from './components/UnifiedFindingsList';
import { QuickTextExport } from './components/QuickTextExport';
import { PatientProfileSummary } from './components/PatientProfileSummary';
import { QuickClinicalInputs } from './components/QuickClinicalInputs';
import { SessionHistoryPanel } from './components/SessionHistoryPanel';

const APS_SAMPLE_CASES = [
  {
    title: 'CV + ERC + AINE (Triple Whammy)',
    text: `Paciente femenino 78 años, control cardiovascular APS. HTA, DM2, Falla Cardíaca FEy 40%, Osteoartrosis de rodilla.
Evolución: Refiere edema de EEII y dolor articular. Creatinina 1.8 mg/dL (previo 1.1), VFG 28 mL/min. K+: 5.4 mEq/L. PA: 155/90 mmHg.
Receta vigente:
- Enalapril 20 mg c/12 hrs
- Espironolactona 25 mg/día
- Furosemida 40 mg/día
- Metformina 850 mg c/12 hrs
- Celecoxib 200 mg c/12 hrs (iniciado hace 1 semana)
- Digoxina 0.25 mg/día
- Omeprazol 20 mg/día (uso continuo hace 3 años sin antecedente de úlcera ni HDA)
- Clopidogrel 75 mg/día`,
  },
  {
    title: 'Adulto Mayor Beers/STOPP',
    text: `Paciente masculino 82 años, control crónico APS. DM2, HTA, insomnio crónico, antecedente de 2 caídas en último trimestre.
Evolución: Glicemias capilares matinales 58–65 mg/dL, HbA1c 6.1%. VFG 36 mL/min.
Terapia crónica actual:
- Glibenclamida 5 mg c/12 hrs
- Clonazepam 1 mg noche (hace 4 años)
- Amitriptilina 25 mg noche por dolor neuropático leve
- Enalapril 10 mg c/12 hrs
- Atorvastatina 20 mg noche
- Omeprazol 20 mg/día sin indicación documentada`,
  },
  {
    title: 'Duplicidad + QTc / Anticoagulación',
    text: `Paciente masculino 68 años, FA crónica, HTA y DM2. Trae receta de extrasistema y control CESFAM.
Evolución: Consulta por cuadro bronquial agudo. ECG previo con QTc 485 ms. INR actual: 3.9. VFG 52 mL/min.
Terapia indicada:
- Acenocumarol 2 mg según esquema
- Amiodarona 200 mg/día
- Claritromicina 500 mg c/12 hrs por 7 días
- Losartán 50 mg c/12 hrs
- Candesartán 8 mg/día
- Vildagliptina 50 mg c/12 hrs
- Insulina NPH 22 UI AM / 10 UI PM`,
  },
];

const App: React.FC = () => {
  const [medicalEvolution, setMedicalEvolution] = useState('');
  const [inputNotice, setInputNotice] = useState<string | null>(null);
  const [previousTextBeforeAnonymize, setPreviousTextBeforeAnonymize] = useState<string | null>(null);
  const [anonymizedNotice, setAnonymizedNotice] = useState<string | null>(null);
  const [state, setState] = useState<ProcessingState>({
    isLoading: false,
    error: null,
    result: null,
  });
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [quickClinicalData, setQuickClinicalData] =
    useState<QuickClinicalData>(EMPTY_QUICK_CLINICAL_DATA);
  const [analysisVersion, setAnalysisVersion] = useState(0);
  const [includeMissingData, setIncludeMissingData] = useState(false);
  const [noteFormat, setNoteFormat] = useState<ClinicalNoteFormat>('sismaule');
  const [sessionHistory, setSessionHistory] = useState<SessionReviewEntry[]>(() =>
    loadSessionHistory()
  );
  const [showHistory, setShowHistory] = useState(false);
  const [savedCurrentAnalysis, setSavedCurrentAnalysis] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const resultRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const detectedSensitiveItems = useMemo(() => {
    return detectSensitiveData(medicalEvolution);
  }, [medicalEvolution]);

  const sensitiveSummary = useMemo(() => {
    return formatSensitiveSummary(detectedSensitiveItems);
  }, [detectedSensitiveItems]);

  const selectedFindings = useMemo(() => {
    if (!state.result) return [];
    return state.result.hallazgos.filter((h) => selectedIds.has(h.id));
  }, [state.result, selectedIds]);

  const clinicalNoteText = useMemo(() => {
    const missing = includeMissingData ? state.result?.perfilPaciente?.datosFaltantes : undefined;
    return formatClinicalOutput({
      format: noteFormat,
      selectedFindings,
      resumenRapido: state.result?.resumenRapido,
      perfilPaciente: state.result?.perfilPaciente,
      missingDataToInclude: missing,
    });
  }, [noteFormat, selectedFindings, includeMissingData, state.result]);

  const handleAnonymize = () => {
    if (!medicalEvolution.trim()) return;
    const { anonymizedText, replacementsCount, items } = anonymizeClinicalText(medicalEvolution);
    if (replacementsCount === 0) {
      setInputNotice('No se detectaron RUT, nombres etiquetados, fichas, teléfonos ni correos para anonimizar.');
      setAnonymizedNotice(null);
      setPreviousTextBeforeAnonymize(null);
      return;
    }
    setPreviousTextBeforeAnonymize(medicalEvolution);
    setMedicalEvolution(anonymizedText);
    setInputNotice(null);
    setAnonymizedNotice(
      `Datos anonimizados localmente (${formatSensitiveSummary(items)}).`
    );
    textareaRef.current?.focus();
  };

  const handleUndoAnonymize = () => {
    if (previousTextBeforeAnonymize === null) return;
    setMedicalEvolution(previousTextBeforeAnonymize);
    setPreviousTextBeforeAnonymize(null);
    setAnonymizedNotice(null);
    textareaRef.current?.focus();
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setState((prev) => ({
      ...prev,
      isLoading: false,
      error: null,
    }));
  };

  const handleProcess = async () => {
    const composedEvolution = composeEvolutionWithQuickData(medicalEvolution, quickClinicalData);
    if (!composedEvolution.trim()) {
      setInputNotice('Pega la evolución médica o ingresa datos clínicos rápidos para iniciar la revisión.');
      textareaRef.current?.focus();
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setInputNotice(null);
    setState({ isLoading: true, error: null, result: null });
    setSelectedIds(new Set());
    setIncludeMissingData(false);
    setSavedCurrentAnalysis(false);

    try {
      const result = await detectPRMAndInteractions(composedEvolution, controller.signal);
      if (abortControllerRef.current !== controller) return;
      // Preseleccionar automáticamente hallazgos de prioridad Alta y Moderada
      const initialSelected = new Set(
        result.hallazgos
          .filter((h) => h.prioridad === 'Alta' || h.prioridad === 'Moderada')
          .map((h) => h.id)
      );
      setSelectedIds(initialSelected);
      setAnalysisVersion((v) => v + 1);
      setState({ isLoading: false, error: null, result });
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return;
      }
      setState({
        isLoading: false,
        error: err?.message || 'Ocurrió un error al procesar la revisión. Intenta nuevamente.',
        result: null,
      });
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setMedicalEvolution(text);
        setInputNotice(null);
        setPreviousTextBeforeAnonymize(null);
        setAnonymizedNotice(null);
        textareaRef.current?.focus();
      }
    } catch {
      setInputNotice('No se pudo leer el portapapeles. Pega manualmente con Ctrl+V o Cmd+V.');
      textareaRef.current?.focus();
    }
  };

  const handleClear = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setMedicalEvolution('');
    setQuickClinicalData(EMPTY_QUICK_CLINICAL_DATA);
    setInputNotice(null);
    setPreviousTextBeforeAnonymize(null);
    setAnonymizedNotice(null);
    setState({ isLoading: false, error: null, result: null });
    setSelectedIds(new Set());
    setIncludeMissingData(false);
    setSavedCurrentAnalysis(false);
    setShowPreview(false);
    textareaRef.current?.focus();
  };

  const handleUpdateFinding = (updated: HallazgoClinico) => {
    const priorityRank: Record<PrioridadClinica, number> = { Alta: 0, Moderada: 1, Baja: 2 };
    setSavedCurrentAnalysis(false);
    setState((prev) => {
      if (!prev.result) return prev;
      const hallazgos = prev.result.hallazgos
        .map((h) => (h.id === updated.id ? updated : h))
        .sort((a, b) => priorityRank[a.prioridad] - priorityRank[b.prioridad]);
      return {
        ...prev,
        result: { ...prev.result, hallazgos },
      };
    });
  };

  const handleAddManualFinding = (draft: Omit<HallazgoClinico, 'id'>) => {
    const priorityRank: Record<PrioridadClinica, number> = { Alta: 0, Moderada: 1, Baja: 2 };
    const newId = `manual-${Date.now()}`;
    const newFinding: HallazgoClinico = {
      ...draft,
      id: newId,
      esManual: true,
    };

    setSavedCurrentAnalysis(false);
    setState((prev) => {
      if (!prev.result) return prev;
      const hallazgos = [newFinding, ...prev.result.hallazgos].sort(
        (a, b) => priorityRank[a.prioridad] - priorityRank[b.prioridad]
      );
      return {
        ...prev,
        result: { ...prev.result, hallazgos },
      };
    });

    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.add(newId);
      return next;
    });
  };

  const handleDeleteFinding = (id: string) => {
    setSavedCurrentAnalysis(false);
    setState((prev) => {
      if (!prev.result) return prev;
      return {
        ...prev,
        result: {
          ...prev.result,
          hallazgos: prev.result.hallazgos.filter((h) => h.id !== id),
        },
      };
    });
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const handleToggleSelect = (id: string) => {
    setSavedCurrentAnalysis(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    if (!state.result) return;
    setSavedCurrentAnalysis(false);
    setSelectedIds(new Set(state.result.hallazgos.map((h) => h.id)));
  };

  const handleSelectHighModerate = () => {
    if (!state.result) return;
    setSavedCurrentAnalysis(false);
    setSelectedIds(
      new Set(
        state.result.hallazgos
          .filter((h) => h.prioridad === 'Alta' || h.prioridad === 'Moderada')
          .map((h) => h.id)
      )
    );
  };

  const handleSelectNone = () => {
    setSavedCurrentAnalysis(false);
    setSelectedIds(new Set());
  };

  const handleSaveToSession = () => {
    if (!state.result || savedCurrentAnalysis) return;
    const entry = createSessionEntry({
      result: state.result,
      selectedFindings,
      notaClinica: clinicalNoteText,
    });
    setSessionHistory((prev) => {
      const next = [entry, ...prev].slice(0, 100);
      saveSessionHistory(next);
      return next;
    });
    setSavedCurrentAnalysis(true);
  };

  const handleDeleteHistoryEntry = (id: string) => {
    setSessionHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveSessionHistory(next);
      return next;
    });
  };

  const handleClearHistory = () => {
    setSessionHistory([]);
    saveSessionHistory([]);
  };

  const handleCopySelected = async () => {
    if (!state.result) return;
    const ok = await copyTextToClipboard(clinicalNoteText);
    if (!ok) {
      setInputNotice('No se pudo copiar automáticamente. Usa "Vista previa" para copiar el texto.');
      return;
    }
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1800);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleProcess();
    }
  };

  const handleDownloadPDF = () => {
    if (!state.result) return;
    const missing = includeMissingData ? state.result.perfilPaciente?.datosFaltantes : undefined;
    downloadClinicalPdf({
      format: noteFormat,
      resumenRapido: state.result.resumenRapido,
      selectedFindings,
      perfilPaciente: state.result.perfilPaciente,
      missingDataToInclude: missing,
    });
  };

  const totalFindings = state.result?.hallazgos.length ?? 0;
  const selectedCount = selectedFindings.length;
  const canCopyNote = state.result !== null && (totalFindings === 0 || selectedCount > 0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col selection:bg-teal-100 selection:text-teal-900">
      {/* Clean Single-Row Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <span className="font-display font-bold text-base text-slate-900 tracking-tight whitespace-nowrap shrink-0">
            Revisión de Medicación APS
          </span>

          <nav
            aria-label="Secciones de la revisión"
            className="hidden sm:flex items-center gap-6 text-xs font-medium text-slate-600"
          >
            <a
              href="#evolucion"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Evolución
            </a>
            {state.result && (
              <a
                href="#hallazgos"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Hallazgos ({totalFindings})
              </a>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                showHistory
                  ? 'bg-teal-50 text-teal-900 border-teal-300'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <ClipboardList size={14} className="text-teal-700" />
              <span>Jornada ({sessionHistory.length})</span>
            </button>

            {medicalEvolution ? (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <RotateCcw size={14} />
                <span>Limpiar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePasteClipboard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <Clipboard size={14} />
                <span>Pegar ficha</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-7 flex-grow space-y-6 w-full">
        {/* Intro Context Line */}
        <div className="space-y-1">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
            Evaluación farmacoterapéutica sin entrevista
          </h1>
          <p className="text-sm text-slate-600">
            Detecta PRM, ajuste renal, criterios Beers/STOPP e interacciones relevantes en una lista única de 1 línea por hallazgo lista para ficha clínica.
          </p>
        </div>

        {showHistory && (
          <SessionHistoryPanel
            entries={sessionHistory}
            onClose={() => setShowHistory(false)}
            onDeleteEntry={handleDeleteHistoryEntry}
            onClearAll={handleClearHistory}
          />
        )}

        {/* Input Section */}
        <section
          id="evolucion"
          className="bg-white rounded-xl border border-slate-200 overflow-hidden transition-colors focus-within:border-teal-600"
        >
          <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3">
            <label
              htmlFor="evolution-input"
              className="font-display font-semibold text-slate-800 text-sm"
            >
              Evolución médica, diagnósticos y receta vigente
            </label>

            <div className="flex items-center gap-2">
              {medicalEvolution.trim() && (
                <button
                  type="button"
                  onClick={handleAnonymize}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                    detectedSensitiveItems.length > 0
                      ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {detectedSensitiveItems.length > 0 ? (
                    <ShieldAlert size={13} className="text-amber-600" />
                  ) : (
                    <ShieldCheck size={13} className="text-teal-700" />
                  )}
                  <span>Anonimizar</span>
                </button>
              )}

              <button
                type="button"
                onClick={handlePasteClipboard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <Clipboard size={13} className="text-teal-700" />
                <span>Pegar</span>
              </button>
            </div>
          </div>

          <div className="p-5">
            <textarea
              id="evolution-input"
              ref={textareaRef}
              rows={8}
              value={medicalEvolution}
              onChange={(e) => {
                setMedicalEvolution(e.target.value);
                if (inputNotice) setInputNotice(null);
                if (anonymizedNotice) setAnonymizedNotice(null);
                if (previousTextBeforeAnonymize !== null) setPreviousTextBeforeAnonymize(null);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Pega aquí la evolución clínica, edad, laboratorios (VFG, creatinina, K+, HbA1c, INR) y medicamentos indicados..."
              className="w-full font-sans text-sm text-slate-800 leading-relaxed bg-transparent border-0 focus:outline-none focus:ring-0 resize-y min-h-[168px] placeholder:text-slate-400"
            />

            {detectedSensitiveItems.length > 0 && (
              <div
                role="status"
                className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldAlert size={14} className="shrink-0 text-amber-600" />
                  <span>
                    Posibles datos identificatorios detectados ({sensitiveSummary}). Puedes anonimizarlos con un clic antes de analizar.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAnonymize}
                  className="font-semibold text-amber-950 underline underline-offset-2 hover:text-amber-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 rounded"
                >
                  Anonimizar datos
                </button>
              </div>
            )}

            {anonymizedNotice && detectedSensitiveItems.length === 0 && (
              <div
                role="status"
                className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3.5 py-2 text-xs text-emerald-900"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck size={14} className="shrink-0 text-emerald-600" />
                  <span>{anonymizedNotice}</span>
                </div>
                {previousTextBeforeAnonymize !== null && (
                  <button
                    type="button"
                    onClick={handleUndoAnonymize}
                    className="font-semibold text-emerald-950 underline underline-offset-2 hover:text-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                  >
                    Deshacer
                  </button>
                )}
              </div>
            )}

            {inputNotice && (
              <p className="mt-2 text-xs font-medium text-amber-700" role="alert">
                {inputNotice}
              </p>
            )}

            <QuickClinicalInputs
              value={quickClinicalData}
              onChange={setQuickClinicalData}
            />

            {/* Sample APS Cases & Primary Action */}
            <div className="mt-4 pt-4 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500 font-medium">Casos APS:</span>
                {APS_SAMPLE_CASES.map((sample, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setMedicalEvolution(sample.text);
                      setInputNotice(null);
                      setPreviousTextBeforeAnonymize(null);
                      setAnonymizedNotice(null);
                      textareaRef.current?.focus();
                    }}
                    className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200/80 text-slate-700 hover:text-slate-900 font-medium text-xs transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  >
                    {sample.title}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2.5 ml-auto">
                {state.isLoading ? (
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  >
                    <X size={14} />
                    <span>Cancelar</span>
                  </button>
                ) : (
                  <span className="text-xs text-slate-400 hidden sm:inline font-mono">
                    Ctrl+Enter
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleProcess}
                  disabled={state.isLoading}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-display font-semibold text-sm text-white whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 ${
                    state.isLoading
                      ? 'bg-slate-400 cursor-wait'
                      : 'bg-teal-700 hover:bg-teal-800'
                  }`}
                >
                  {state.isLoading ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Revisando terapia...</span>
                    </>
                  ) : (
                    <span>Revisar terapia</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Error Alert */}
        {state.error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-800 px-5 py-4 rounded-xl flex items-start gap-3 text-sm"
          >
            <AlertCircle size={18} className="shrink-0 text-red-600 mt-0.5" />
            <p className="font-medium">{state.error}</p>
          </div>
        )}

        {/* Loading Skeleton matching Unified Findings List geometry */}
        {state.isLoading && (
          <section
            aria-label="Cargando análisis clínico"
            className="bg-white rounded-xl border border-slate-200 overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/60 flex items-center justify-between">
              <div className="h-5 w-48 bg-slate-200/80 rounded animate-pulse" />
              <div className="h-5 w-32 bg-slate-200/80 rounded animate-pulse" />
            </div>
            <div className="divide-y divide-slate-200/80">
              {[0, 1, 2].map((i) => (
                <div key={i} className="px-5 py-4 flex items-start gap-3.5">
                  <div className="h-4 w-4 mt-1 bg-slate-200 rounded animate-pulse shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-56 bg-slate-200/80 rounded animate-pulse" />
                    <div className="h-4 w-full max-w-2xl bg-slate-100 rounded animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Results Workspace */}
        {state.result && !state.isLoading && (
          <div id="hallazgos" ref={resultRef} className="space-y-4">
            {/* Summary & Export Action Bar */}
            <section className="bg-white rounded-xl px-5 py-4 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-display font-semibold text-slate-900 text-sm">
                    {state.result.resumenRapido}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">
                      {totalFindings} {totalFindings === 1 ? 'hallazgo' : 'hallazgos'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-teal-800 font-medium">
                      {selectedCount} {selectedCount === 1 ? 'seleccionado' : 'seleccionados'} para ficha
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowPreview((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                      showPreview
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {showPreview ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    <span>Vista previa</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopySelected}
                    disabled={!canCopyNote}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1 ${
                      !canCopyNote
                        ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                        : copiedAll
                          ? 'bg-emerald-600 text-white'
                          : 'bg-teal-700 hover:bg-teal-800 text-white'
                    }`}
                  >
                    {copiedAll ? <Check size={14} /> : <Copy size={14} />}
                    <span>
                      {copiedAll
                        ? 'Copiado a ficha'
                        : totalFindings === 0
                          ? 'Copiar nota sin hallazgos'
                          : `Copiar seleccionados (${selectedCount})`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadPDF}
                    disabled={!canCopyNote}
                    title="Descargar informe clínico estructurado en PDF"
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                      !canCopyNote
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Download size={14} />
                    <span>PDF</span>
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-500 font-medium">Formato:</span>
                  <div
                    className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200/80"
                    role="radiogroup"
                    aria-label="Formato de nota clínica"
                  >
                    {(
                      [
                        { id: 'sismaule', label: 'SISMAULE' },
                        { id: 'soap', label: 'SOAP' },
                        { id: 'interconsulta', label: 'Interconsulta' },
                      ] as { id: ClinicalNoteFormat; label: string }[]
                    ).map((opt) => {
                      const active = noteFormat === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setNoteFormat(opt.id)}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                            active
                              ? 'bg-white text-teal-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSaveToSession}
                  disabled={!canCopyNote || savedCurrentAnalysis}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                    savedCurrentAnalysis
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 cursor-default'
                      : !canCopyNote
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-teal-600 hover:text-teal-800'
                  }`}
                >
                  {savedCurrentAnalysis ? (
                    <>
                      <BookmarkCheck size={14} className="text-emerald-600" />
                      <span>Registrado en jornada</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus size={14} className="text-teal-700" />
                      <span>Registrar en jornada</span>
                    </>
                  )}
                </button>
              </div>
            </section>

            {/* Live Collapsible Clinical Note Preview */}
            {showPreview && (
              <QuickTextExport
                text={clinicalNoteText}
                selectedCount={selectedCount}
                formatLabel={FORMAT_LABELS[noteFormat]}
              />
            )}

            {/* Extracted Patient Profile & Deterministic Checks */}
            {state.result.perfilPaciente && (
              <PatientProfileSummary
                perfil={state.result.perfilPaciente}
                includeMissingData={includeMissingData}
                onToggleIncludeMissingData={() => setIncludeMissingData((prev) => !prev)}
              />
            )}

            {/* Unified Selectable Findings List */}
            <UnifiedFindingsList
              hallazgos={state.result.hallazgos}
              analysisVersion={analysisVersion}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onSelectAll={handleSelectAll}
              onSelectHighModerate={handleSelectHighModerate}
              onSelectNone={handleSelectNone}
              onUpdateFinding={handleUpdateFinding}
              onAddManualFinding={handleAddManualFinding}
              onDeleteFinding={handleDeleteFinding}
            />
          </div>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 mt-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <p>Farmacia Clínica APS · Revisión de Medicación sin Entrevista</p>
          <p>Herramienta de apoyo técnico; validar siempre según criterio clínico.</p>
        </div>
      </footer>
    </div>
  );
};

export default App;
