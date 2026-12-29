import {
  ClasificacionPRM,
  HallazgoClinico,
  OrigenHallazgo,
  PerfilPacienteExtraido,
  PrioridadClinica,
  RevisionMedicacionResult,
} from '../types';

const PRIORITY_RANK: Record<PrioridadClinica, number> = {
  Alta: 0,
  Moderada: 1,
  Baja: 2,
};

const VALID_PRM_CLASSES = new Set<ClasificacionPRM>(['Necesidad', 'Efectividad', 'Seguridad']);

function isValidPerfilPaciente(value: unknown): value is PerfilPacienteExtraido {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    Array.isArray(v.diagnosticos) &&
    Array.isArray(v.medicamentos) &&
    typeof v.totalMedicamentos === 'number' &&
    typeof v.parametros === 'object' &&
    v.parametros !== null &&
    typeof v.cargaAnticolinergica === 'object' &&
    v.cargaAnticolinergica !== null &&
    Array.isArray(v.datosFaltantes) &&
    Array.isArray(v.reglasDeterministicasActivadas)
  );
}

export async function detectPRMAndInteractions(
  medicalEvolution: string,
  signal?: AbortSignal
): Promise<RevisionMedicacionResult> {
  const response = await fetch('/api/detect-prm', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ medicalEvolution }),
    signal,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(
      errorData.error || `Error en el servidor al realizar el análisis (${response.status})`
    );
  }

  const data = await response.json();

  const rawHallazgos = Array.isArray(data.hallazgos) ? data.hallazgos : [];
  const usedIds = new Set<string>();

  const hallazgos: HallazgoClinico[] = rawHallazgos
    .map((item: any, idx: number): HallazgoClinico => {
      const prioridad: PrioridadClinica = ['Alta', 'Moderada', 'Baja'].includes(item.prioridad)
        ? item.prioridad
        : 'Moderada';
      const origen: OrigenHallazgo = item.origen === 'Interacción' ? 'Interacción' : 'PRM';

      let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `hal-${idx + 1}`;
      if (usedIds.has(id)) {
        id = `hal-${idx + 1}`;
        let suffix = 2;
        while (usedIds.has(id)) {
          id = `hal-${idx + 1}-${suffix}`;
          suffix += 1;
        }
      }
      usedIds.add(id);

      const clasificacionPRM: ClasificacionPRM | undefined =
        typeof item.clasificacionPRM === 'string' &&
        VALID_PRM_CLASSES.has(item.clasificacionPRM as ClasificacionPRM)
          ? (item.clasificacionPRM as ClasificacionPRM)
          : undefined;

      return {
        id,
        farmacos: item.farmacos || 'No especificado',
        origen,
        categoria: item.categoria || (origen === 'Interacción' ? 'Interacción' : 'Seguridad'),
        prioridad,
        problema: item.problema || '',
        sugerencia: item.sugerencia || '',
        ...(clasificacionPRM ? { clasificacionPRM } : {}),
        ...(typeof item.criterioClinico === 'string' && item.criterioClinico.trim()
          ? { criterioClinico: item.criterioClinico.trim() }
          : {}),
        ...(typeof item.fundamento === 'string' && item.fundamento.trim()
          ? { fundamento: item.fundamento.trim() }
          : {}),
        ...(typeof item.monitoreo === 'string' && item.monitoreo.trim()
          ? { monitoreo: item.monitoreo.trim() }
          : {}),
      };
    })
    .sort((a: HallazgoClinico, b: HallazgoClinico) => PRIORITY_RANK[a.prioridad] - PRIORITY_RANK[b.prioridad]);

  return {
    resumenRapido:
      data.resumenRapido ||
      (hallazgos.length === 0
        ? 'Sin hallazgos farmacoterapéuticos relevantes en los antecedentes revisados.'
        : `Se identificaron ${hallazgos.length} hallazgo${hallazgos.length === 1 ? '' : 's'} clínico${hallazgos.length === 1 ? '' : 's'} priorizados.`),
    hallazgos,
    perfilPaciente: isValidPerfilPaciente(data.perfilPaciente) ? data.perfilPaciente : undefined,
  };
}
