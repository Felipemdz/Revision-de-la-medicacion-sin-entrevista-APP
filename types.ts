export type PrioridadClinica = 'Alta' | 'Moderada' | 'Baja';

export type OrigenHallazgo = 'PRM' | 'Interacción';

export type ClasificacionPRM = 'Necesidad' | 'Efectividad' | 'Seguridad';

export type CategoriaClinica =
  | 'Ajuste renal'
  | 'Beers/STOPP'
  | 'Interacción'
  | 'Seguridad'
  | 'Duplicidad'
  | 'Dosis'
  | 'Necesidad'
  | 'Efectividad';

export interface HallazgoClinico {
  id: string;
  farmacos: string;
  origen: OrigenHallazgo;
  categoria: string;
  prioridad: PrioridadClinica;
  problema: string;
  sugerencia: string;
  clasificacionPRM?: ClasificacionPRM;
  criterioClinico?: string;
  fundamento?: string;
  monitoreo?: string;
  esManual?: boolean;
}

export interface QuickClinicalData {
  edad: string;
  sexo: '' | 'F' | 'M';
  pesoKg: string;
  creatininaMgDl: string;
  vfg: string;
  potasioMeqL: string;
  hba1cPct: string;
  pa: string;
  inr: string;
  alergias: string;
}

export interface MedicamentoDetectado {
  nombre: string;
  dosis: string;
  clase?: string;
  acbScore?: number;
}

export interface ParametrosClinicos {
  edad: number | null;
  sexo: 'F' | 'M' | null;
  pesoKg: number | null;
  creatininaMgDl: number | null;
  vfgDocumentada: number | null;
  vfgCkdEpi: number | null;
  vfgEfectiva: number | null;
  estadioERC: string | null;
  crClCockcroftGault: number | null;
  potasioMeqL: number | null;
  hba1cPct: number | null;
  inr: number | null;
  qtcMs: number | null;
  pa: string | null;
}

export interface CargaAnticolinergica {
  puntajeTotal: number;
  nivel: 'Nula' | 'Baja' | 'Moderada' | 'Alta';
  farmacosContribuyentes: { nombre: string; puntaje: number }[];
}

export interface PerfilPacienteExtraido {
  diagnosticos: string[];
  medicamentos: MedicamentoDetectado[];
  totalMedicamentos: number;
  polimedicacion: 'No' | 'Polimedicación (≥5)' | 'Polimedicación excesiva (≥10)';
  parametros: ParametrosClinicos;
  cargaAnticolinergica: CargaAnticolinergica;
  datosFaltantes: string[];
  reglasDeterministicasActivadas: string[];
}

export interface RevisionMedicacionResult {
  resumenRapido: string;
  hallazgos: HallazgoClinico[];
  perfilPaciente?: PerfilPacienteExtraido;
}

export interface ProcessingState {
  isLoading: boolean;
  error: string | null;
  result: RevisionMedicacionResult | null;
}

export type ClinicalNoteFormat = 'sismaule' | 'soap' | 'interconsulta';

export interface SessionReviewEntry {
  id: string;
  timestamp: string;
  edad: number | null;
  sexo: 'F' | 'M' | null;
  totalMedicamentos: number;
  vfgEfectiva: number | null;
  acbTotal: number;
  totalHallazgos: number;
  altaCount: number;
  moderadaCount: number;
  bajaCount: number;
  categorias: Record<string, number>;
  resumenRapido: string;
  notaClinica: string;
}
