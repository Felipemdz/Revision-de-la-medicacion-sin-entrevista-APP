export type PrioridadClinica = 'Alta' | 'Moderada' | 'Baja';

export type OrigenHallazgo = 'PRM' | 'Interacción';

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
}

export interface RevisionMedicacionResult {
  resumenRapido: string;
  hallazgos: HallazgoClinico[];
}

export interface ProcessingState {
  isLoading: boolean;
  error: string | null;
  result: RevisionMedicacionResult | null;
}
