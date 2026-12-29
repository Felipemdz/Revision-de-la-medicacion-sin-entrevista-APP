import {
  CargaAnticolinergica,
  ClasificacionPRM,
  MedicamentoDetectado,
  OrigenHallazgo,
  ParametrosClinicos,
  PerfilPacienteExtraido,
} from '../types';

export interface AlertaDeterministica {
  code: string;
  farmacos: string;
  origen: OrigenHallazgo;
  categoria: string;
  prioridad: 'Alta' | 'Moderada';
  problema: string;
  sugerencia: string;
  clasificacionPRM: ClasificacionPRM;
  criterioClinico: string;
  fundamento: string;
  monitoreo: string;
  resumenRegla: string;
  keywords: string[];
}

export interface DeterministicAnalysisResult {
  perfilBase: Omit<PerfilPacienteExtraido, 'diagnosticos'>;
  alertasDeterministicas: AlertaDeterministica[];
}

interface DrugCatalogEntry {
  canonical: string;
  aliases?: string[];
  clase: string;
  acb: 0 | 1 | 2 | 3;
  qtcRisk?: boolean;
  renalSensitive?: boolean;
  potassiumSensitive?: boolean;
  beersOlderAdult?: boolean;
  hypoglycemic?: boolean;
}

// Catálogo clínico APS / CESFAM Chile (valores ACB según escala Anticholinergic Cognitive Burden)
const DRUG_CATALOG: DrugCatalogEntry[] = [
  // IECA
  { canonical: 'Enalapril', clase: 'IECA', acb: 0, renalSensitive: true, potassiumSensitive: true },
  { canonical: 'Captopril', clase: 'IECA', acb: 0, renalSensitive: true, potassiumSensitive: true },
  { canonical: 'Lisinopril', clase: 'IECA', acb: 0, renalSensitive: true, potassiumSensitive: true },
  { canonical: 'Ramipril', clase: 'IECA', acb: 0, renalSensitive: true, potassiumSensitive: true },
  // ARA-II
  { canonical: 'Losartán', aliases: ['losartan'], clase: 'ARA-II', acb: 0, renalSensitive: true, potassiumSensitive: true },
  { canonical: 'Candesartán', aliases: ['candesartan'], clase: 'ARA-II', acb: 0, renalSensitive: true, potassiumSensitive: true },
  { canonical: 'Valsartán', aliases: ['valsartan'], clase: 'ARA-II', acb: 0, renalSensitive: true, potassiumSensitive: true },
  { canonical: 'Telmisartán', aliases: ['telmisartan'], clase: 'ARA-II', acb: 0, renalSensitive: true, potassiumSensitive: true },
  // Diuréticos
  { canonical: 'Furosemida', clase: 'Diurético de asa', acb: 1, renalSensitive: true, potassiumSensitive: true },
  { canonical: 'Hidroclorotiazida', aliases: ['hctz'], clase: 'Tiazida', acb: 0, renalSensitive: true, potassiumSensitive: true },
  { canonical: 'Clortalidona', clase: 'Tiazida', acb: 0, renalSensitive: true, potassiumSensitive: true },
  { canonical: 'Indapamida', clase: 'Tiazida', acb: 0, renalSensitive: true, potassiumSensitive: true },
  { canonical: 'Espironolactona', clase: 'Antagonista MR', acb: 0, renalSensitive: true, potassiumSensitive: true },
  // AINE / COX-2
  { canonical: 'Celecoxib', clase: 'COX-2', acb: 0, renalSensitive: true, potassiumSensitive: true, beersOlderAdult: true },
  { canonical: 'Ibuprofeno', clase: 'AINE', acb: 0, renalSensitive: true, potassiumSensitive: true, beersOlderAdult: true },
  { canonical: 'Diclofenaco', clase: 'AINE', acb: 0, renalSensitive: true, potassiumSensitive: true, beersOlderAdult: true },
  { canonical: 'Naproxeno', clase: 'AINE', acb: 0, renalSensitive: true, potassiumSensitive: true, beersOlderAdult: true },
  { canonical: 'Ketorolaco', clase: 'AINE', acb: 0, renalSensitive: true, potassiumSensitive: true, beersOlderAdult: true },
  { canonical: 'Meloxicam', clase: 'AINE', acb: 0, renalSensitive: true, potassiumSensitive: true, beersOlderAdult: true },
  { canonical: 'Piroxicam', clase: 'AINE', acb: 0, renalSensitive: true, potassiumSensitive: true, beersOlderAdult: true },
  // Diabetes
  { canonical: 'Metformina', clase: 'Biguanida', acb: 0, renalSensitive: true, hypoglycemic: true },
  { canonical: 'Glibenclamida', aliases: ['gliburida'], clase: 'Sulfonilurea', acb: 0, renalSensitive: true, beersOlderAdult: true, hypoglycemic: true },
  { canonical: 'Glimepirida', clase: 'Sulfonilurea', acb: 0, renalSensitive: true, beersOlderAdult: true, hypoglycemic: true },
  { canonical: 'Vildagliptina', clase: 'iDPP-4', acb: 0, renalSensitive: true, hypoglycemic: true },
  { canonical: 'Sitagliptina', clase: 'iDPP-4', acb: 0, renalSensitive: true, hypoglycemic: true },
  { canonical: 'Linagliptina', clase: 'iDPP-4', acb: 0, hypoglycemic: true },
  { canonical: 'Empagliflozina', clase: 'iSGLT2', acb: 0, renalSensitive: true, hypoglycemic: true },
  { canonical: 'Dapagliflozina', clase: 'iSGLT2', acb: 0, renalSensitive: true, hypoglycemic: true },
  { canonical: 'Insulina NPH', aliases: ['insulina nph', 'nph'], clase: 'Insulina', acb: 0, hypoglycemic: true },
  { canonical: 'Insulina cristalina', aliases: ['insulina cristalina', 'insulina regular'], clase: 'Insulina', acb: 0, hypoglycemic: true },
  { canonical: 'Insulina glargina', aliases: ['insulina glargina', 'glargina'], clase: 'Insulina', acb: 0, hypoglycemic: true },
  // Cardiovascular / Antitrombóticos / Antiarrítmicos
  { canonical: 'Digoxina', clase: 'Digitálico', acb: 1, renalSensitive: true, potassiumSensitive: true, beersOlderAdult: true },
  { canonical: 'Amiodarona', clase: 'Antiarrítmico', acb: 0, qtcRisk: true, beersOlderAdult: true },
  { canonical: 'Atenolol', clase: 'Betabloqueador', acb: 1, renalSensitive: true },
  { canonical: 'Carvedilol', clase: 'Betabloqueador', acb: 0 },
  { canonical: 'Bisoprolol', clase: 'Betabloqueador', acb: 0 },
  { canonical: 'Propranolol', clase: 'Betabloqueador', acb: 0 },
  { canonical: 'Amlodipino', clase: 'BCC', acb: 0 },
  { canonical: 'Nifedipino', clase: 'BCC', acb: 1 },
  { canonical: 'Atorvastatina', clase: 'Estatina', acb: 0 },
  { canonical: 'Rosuvastatina', clase: 'Estatina', acb: 0 },
  { canonical: 'Simvastatina', clase: 'Estatina', acb: 0 },
  { canonical: 'Clopidogrel', clase: 'Antiagregante', acb: 0 },
  { canonical: 'Ácido acetilsalicílico', aliases: ['acido acetilsalicilico', 'aas', 'aspirina'], clase: 'Antiagregante', acb: 0 },
  { canonical: 'Acenocumarol', clase: 'AVK', acb: 0 },
  { canonical: 'Warfarina', clase: 'AVK', acb: 1 },
  { canonical: 'Rivaroxabán', aliases: ['rivaroxaban'], clase: 'DOAC', acb: 0, renalSensitive: true },
  { canonical: 'Apixabán', aliases: ['apixaban'], clase: 'DOAC', acb: 0, renalSensitive: true },
  { canonical: 'Dabigatrán', aliases: ['dabigatran'], clase: 'DOAC', acb: 0, renalSensitive: true },
  // Gastrointestinal
  { canonical: 'Omeprazol', clase: 'IBP', acb: 0, beersOlderAdult: true },
  { canonical: 'Esomeprazol', clase: 'IBP', acb: 0, beersOlderAdult: true },
  { canonical: 'Lansoprazol', clase: 'IBP', acb: 0, beersOlderAdult: true },
  { canonical: 'Pantoprazol', clase: 'IBP', acb: 0, beersOlderAdult: true },
  { canonical: 'Domperidona', clase: 'Procinético', acb: 0, qtcRisk: true },
  { canonical: 'Butilescopolamina', aliases: ['butilescopolamina', 'hioscina', 'viadil'], clase: 'Antiespasmódico', acb: 3, beersOlderAdult: true },
  // SNC / Salud mental / Dolor / Anticolinérgicos
  { canonical: 'Clonazepam', clase: 'Benzodiacepina', acb: 0, beersOlderAdult: true },
  { canonical: 'Diazepam', clase: 'Benzodiacepina', acb: 1, beersOlderAdult: true },
  { canonical: 'Alprazolam', clase: 'Benzodiacepina', acb: 1, beersOlderAdult: true },
  { canonical: 'Lorazepam', clase: 'Benzodiacepina', acb: 0, beersOlderAdult: true },
  { canonical: 'Zopiclona', clase: 'Hipnótico Z', acb: 0, beersOlderAdult: true },
  { canonical: 'Amitriptilina', clase: 'Antidepresivo tricíclico', acb: 3, beersOlderAdult: true },
  { canonical: 'Paroxetina', clase: 'ISRS', acb: 3, beersOlderAdult: true },
  { canonical: 'Sertralina', clase: 'ISRS', acb: 0 },
  { canonical: 'Citalopram', clase: 'ISRS', acb: 0, qtcRisk: true },
  { canonical: 'Escitalopram', clase: 'ISRS', acb: 0, qtcRisk: true },
  { canonical: 'Fluoxetina', clase: 'ISRS', acb: 0, beersOlderAdult: true },
  { canonical: 'Quetiapina', clase: 'Antipsicótico', acb: 3, qtcRisk: true, beersOlderAdult: true },
  { canonical: 'Olanzapina', clase: 'Antipsicótico', acb: 3, beersOlderAdult: true },
  { canonical: 'Haloperidol', clase: 'Antipsicótico', acb: 1, qtcRisk: true, beersOlderAdult: true },
  { canonical: 'Risperidona', clase: 'Antipsicótico', acb: 1, qtcRisk: true, beersOlderAdult: true },
  { canonical: 'Gabapentina', clase: 'Gabapentinoide', acb: 0, renalSensitive: true },
  { canonical: 'Pregabalina', clase: 'Gabapentinoide', acb: 0, renalSensitive: true },
  { canonical: 'Tramadol', clase: 'Opioide', acb: 0, renalSensitive: true, beersOlderAdult: true },
  { canonical: 'Codeína', aliases: ['codeina'], clase: 'Opioide', acb: 1 },
  { canonical: 'Ciclobenzaprina', clase: 'Relajante muscular', acb: 2, beersOlderAdult: true },
  // Antihistamínicos / Urología / Otros
  { canonical: 'Clorfenamina', aliases: ['clorfeniramina'], clase: 'Antihistamínico 1a gen', acb: 3, beersOlderAdult: true },
  { canonical: 'Hidroxicina', clase: 'Antihistamínico 1a gen', acb: 3, qtcRisk: true, beersOlderAdult: true },
  { canonical: 'Oxibutinina', clase: 'Anticolinérgico urinario', acb: 3, beersOlderAdult: true },
  { canonical: 'Alopurinol', clase: 'Antigotoso', acb: 0, renalSensitive: true },
  { canonical: 'Colchicina', clase: 'Antigotoso', acb: 1, renalSensitive: true },
  { canonical: 'Prednisona', clase: 'Corticoide', acb: 1 },
  // Antimicrobianos
  { canonical: 'Claritromicina', clase: 'Macrólido', acb: 0, qtcRisk: true, renalSensitive: true },
  { canonical: 'Azitromicina', clase: 'Macrólido', acb: 0, qtcRisk: true },
  { canonical: 'Ciprofloxacino', clase: 'Quinolona', acb: 0, qtcRisk: true, renalSensitive: true },
  { canonical: 'Levofloxacino', clase: 'Quinolona', acb: 0, qtcRisk: true, renalSensitive: true },
  { canonical: 'Nitrofurantoína', aliases: ['nitrofurantoina'], clase: 'Antimicrobiano urinario', acb: 0, renalSensitive: true, beersOlderAdult: true },
];

export function normalizeForMatch(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseLocaleFloat(raw: string): number {
  return parseFloat(raw.replace(',', '.'));
}

function findCatalogEntry(nameOrText: string): DrugCatalogEntry | null {
  const norm = normalizeForMatch(nameOrText).trim();
  if (!norm) return null;

  for (const entry of DRUG_CATALOG) {
    const candidates = [entry.canonical, ...(entry.aliases ?? [])].map(normalizeForMatch);
    for (const candidate of candidates) {
      const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(candidate)}(?:$|[^a-z0-9])`, 'i');
      if (pattern.test(norm)) {
        return entry;
      }
    }
  }
  return null;
}

/**
 * Ecuación CKD-EPI 2021 (creatinina sin ajuste racial) en mL/min/1.73m².
 */
export function calculateCkdEpi2021(
  creatininaMgDl: number,
  edad: number,
  sexo: 'F' | 'M'
): number {
  const kappa = sexo === 'F' ? 0.7 : 0.9;
  const alpha = sexo === 'F' ? -0.241 : -0.302;
  const sexFactor = sexo === 'F' ? 1.012 : 1.0;

  const ratio = creatininaMgDl / kappa;
  const val =
    142 *
    Math.pow(Math.min(ratio, 1), alpha) *
    Math.pow(Math.max(ratio, 1), -1.2) *
    Math.pow(0.9938, edad) *
    sexFactor;

  return Math.max(1, Math.round(val));
}

/**
 * Ecuación Cockcroft-Gault en mL/min.
 */
export function calculateCockcroftGault(
  creatininaMgDl: number,
  edad: number,
  sexo: 'F' | 'M',
  pesoKg: number
): number {
  const base = ((140 - edad) * pesoKg) / (72 * creatininaMgDl);
  const val = sexo === 'F' ? base * 0.85 : base;
  return Math.max(1, Math.round(val));
}

/**
 * Clasificación KDIGO de estadio ERC según VFG (mL/min/1.73m²).
 */
export function classifyErcStage(vfg: number): string {
  if (vfg >= 90) return 'G1';
  if (vfg >= 60) return 'G2';
  if (vfg >= 45) return 'G3a';
  if (vfg >= 30) return 'G3b';
  if (vfg >= 15) return 'G4';
  return 'G5';
}

export function extractClinicalParameters(text: string): ParametrosClinicos {
  const norm = normalizeForMatch(text);

  // Edad
  let edad: number | null = null;
  const ageMatch =
    norm.match(/\b(\d{1,3})\s*(?:anos|a\b|yo\b)/) ||
    norm.match(/\bedad\s*[:=]?\s*(\d{1,3})\b/);
  if (ageMatch) {
    const parsed = parseInt(ageMatch[1], 10);
    if (parsed >= 1 && parsed <= 120) edad = parsed;
  }

  // Sexo
  let sexo: 'F' | 'M' | null = null;
  if (/\b(?:femenino|femenina|mujer|sexo\s*[:=]?\s*f)\b/.test(norm)) {
    sexo = 'F';
  } else if (/\b(?:masculino|masculina|hombre|varon|sexo\s*[:=]?\s*m)\b/.test(norm)) {
    sexo = 'M';
  }

  // Peso (kg)
  let pesoKg: number | null = null;
  const pesoMatch = norm.match(/\bpeso\s*[:=]?\s*(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:kg|kilos?)?\b/);
  if (pesoMatch) {
    const parsed = parseLocaleFloat(pesoMatch[1]);
    if (parsed >= 20 && parsed <= 250) pesoKg = parsed;
  }

  // Creatinina (mg/dL)
  let creatininaMgDl: number | null = null;
  const creaMatch = norm.match(
    /\b(?:creatinina|crea|scr|cr)\s*[:=]?\s*(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:mg\/?dl)?\b/
  );
  if (creaMatch) {
    const parsed = parseLocaleFloat(creaMatch[1]);
    if (parsed >= 0.2 && parsed <= 20) creatininaMgDl = parsed;
  }

  // VFG documentada
  let vfgDocumentada: number | null = null;
  const vfgMatch = norm.match(
    /\b(?:vfg|tfge?|egfr|fg|filtracion\s+glomerular)\s*[:=]?\s*(?:de\s*)?(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:ml\/?min)?/
  );
  if (vfgMatch) {
    const parsed = parseLocaleFloat(vfgMatch[1]);
    if (parsed >= 1 && parsed <= 180) vfgDocumentada = Math.round(parsed);
  }

  // Potasio (mEq/L)
  let potasioMeqL: number | null = null;
  const kMatch = norm.match(
    /\b(?:potasio|k\+?|kalemia)\s*[:=]?\s*(\d(?:[.,]\d{1,2})?)\s*(?:meq\/?l|mmol\/?l)?\b/
  );
  if (kMatch) {
    const parsed = parseLocaleFloat(kMatch[1]);
    if (parsed >= 1.5 && parsed <= 10) potasioMeqL = parsed;
  }

  // HbA1c (%)
  let hba1cPct: number | null = null;
  const hba1cMatch = norm.match(/\b(?:hba1c|a1c|hemoglobina\s+glicosilada)\s*[:=]?\s*(\d{1,2}(?:[.,]\d{1,2})?)\s*%?/);
  if (hba1cMatch) {
    const parsed = parseLocaleFloat(hba1cMatch[1]);
    if (parsed >= 3 && parsed <= 20) hba1cPct = parsed;
  }

  // INR
  let inr: number | null = null;
  const inrMatch = norm.match(/\binr(?:\s+actual)?\s*[:=]?\s*(\d{1,2}(?:[.,]\d{1,2})?)\b/);
  if (inrMatch) {
    const parsed = parseLocaleFloat(inrMatch[1]);
    if (parsed >= 0.5 && parsed <= 15) inr = parsed;
  }

  // QTc (ms)
  let qtcMs: number | null = null;
  const qtcMatch = norm.match(/\bqtc\s*[:=]?\s*(\d{3})\s*(?:ms)?\b/);
  if (qtcMatch) {
    const parsed = parseInt(qtcMatch[1], 10);
    if (parsed >= 300 && parsed <= 700) qtcMs = parsed;
  }

  // Presión Arterial
  let pa: string | null = null;
  const paMatch = norm.match(/\b(?:p\.?a\.?|presion\s+arterial)\s*[:=]?\s*(\d{2,3}\s*\/\s*\d{2,3})(?:\s*mmhg)?\b/);
  if (paMatch) {
    const [sysStr, diaStr] = paMatch[1].split('/').map((s) => s.trim());
    const sys = parseInt(sysStr, 10);
    const dia = parseInt(diaStr, 10);
    if (sys >= 60 && sys <= 260 && dia >= 30 && dia <= 160 && sys > dia) {
      pa = `${sys}/${dia}`;
    }
  }

  const vfgCkdEpi =
    creatininaMgDl !== null && edad !== null && sexo !== null
      ? calculateCkdEpi2021(creatininaMgDl, edad, sexo)
      : null;

  const crClCockcroftGault =
    creatininaMgDl !== null && edad !== null && sexo !== null && pesoKg !== null
      ? calculateCockcroftGault(creatininaMgDl, edad, sexo, pesoKg)
      : null;

  const vfgEfectiva = vfgDocumentada ?? vfgCkdEpi;
  const estadioERC = vfgEfectiva !== null ? classifyErcStage(vfgEfectiva) : null;

  return {
    edad,
    sexo,
    pesoKg,
    creatininaMgDl,
    vfgDocumentada,
    vfgCkdEpi,
    vfgEfectiva,
    estadioERC,
    crClCockcroftGault,
    potasioMeqL,
    hba1cPct,
    inr,
    qtcMs,
    pa,
  };
}

function extractInlineDose(line: string, matchedAlias: string): string {
  const normLine = normalizeForMatch(line);
  const idx = normLine.indexOf(matchedAlias);
  if (idx === -1) return '';
  const after = line.slice(idx + matchedAlias.length).trim();
  const doseMatch = after.match(
    /^([0-9]+(?:[.,][0-9]+)?\s*(?:mg|mcg|ug|g|ui|mEq|ml|gotas?)(?:\s*(?:\/|\s)\s*(?:[0-9]+\s*(?:h|hr|hrs|horas?)|d[ií]a|noche|am|pm|c\/[0-9]+\s*(?:h|hr|hrs|horas?)))*(?:\s+c\/[0-9]+\s*(?:h|hr|hrs|horas?)|\s+am\s*\/\s*[0-9]+\s*ui\s*pm)?)/i
  );
  if (doseMatch) {
    return doseMatch[1].replace(/\s+/g, ' ').trim();
  }
  return '';
}

export function detectDrugsFromText(text: string): MedicamentoDetectado[] {
  const lines = text.split(/\r?\n/);
  const found = new Map<string, MedicamentoDetectado>();

  for (const line of lines) {
    const normLine = normalizeForMatch(line);
    if (!normLine.trim()) continue;

    for (const entry of DRUG_CATALOG) {
      if (found.has(entry.canonical)) continue;
      const aliases = [entry.canonical, ...(entry.aliases ?? [])].map(normalizeForMatch);
      // Avoid matching generic "nph" if line already doesn't mention insulina or match longest alias first
      const sortedAliases = [...aliases].sort((a, b) => b.length - a.length);
      for (const alias of sortedAliases) {
        const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(alias)}(?:$|[^a-z0-9])`, 'i');
        if (pattern.test(normLine)) {
          const dosis = extractInlineDose(line, alias);
          found.set(entry.canonical, {
            nombre: entry.canonical,
            dosis,
            clase: entry.clase,
            acbScore: entry.acb,
          });
          break;
        }
      }
    }
  }

  return Array.from(found.values());
}

export function enrichDetectedDrugs(
  drugs: { nombre: string; dosis?: string }[]
): MedicamentoDetectado[] {
  const seen = new Set<string>();
  const result: MedicamentoDetectado[] = [];

  for (const drug of drugs) {
    const rawName = (drug.nombre || '').trim();
    if (!rawName) continue;
    const entry = findCatalogEntry(rawName);
    const key = entry ? entry.canonical : normalizeForMatch(rawName);
    if (seen.has(key)) continue;
    seen.add(key);

    result.push({
      nombre: entry ? entry.canonical : rawName,
      dosis: (drug.dosis || '').trim(),
      clase: entry?.clase,
      acbScore: entry?.acb ?? 0,
    });
  }

  return result;
}

export function calculateAnticholinergicBurden(
  meds: MedicamentoDetectado[]
): CargaAnticolinergica {
  const contributorsMap = new Map<string, number>();

  for (const med of meds) {
    const entry = findCatalogEntry(med.nombre);
    const score = med.acbScore ?? entry?.acb ?? 0;
    if (score > 0) {
      const canonical = entry?.canonical ?? med.nombre;
      contributorsMap.set(canonical, Math.max(contributorsMap.get(canonical) ?? 0, score));
    }
  }

  const farmacosContribuyentes = Array.from(contributorsMap.entries())
    .map(([nombre, puntaje]) => ({ nombre, puntaje }))
    .sort((a, b) => b.puntaje - a.puntaje || a.nombre.localeCompare(b.nombre));

  const puntajeTotal = farmacosContribuyentes.reduce((sum, item) => sum + item.puntaje, 0);

  let nivel: CargaAnticolinergica['nivel'] = 'Nula';
  if (puntajeTotal >= 3) {
    nivel = 'Alta';
  } else if (puntajeTotal === 2) {
    nivel = 'Moderada';
  } else if (puntajeTotal === 1) {
    nivel = 'Baja';
  }

  return {
    puntajeTotal,
    nivel,
    farmacosContribuyentes,
  };
}

function parseNumericMgDose(dosis: string): number | null {
  const match = dosis.match(/(\d+(?:[.,]\d+)?)\s*mg/i);
  if (!match) return null;
  return parseLocaleFloat(match[1]);
}

function classifyPolymedication(
  count: number
): PerfilPacienteExtraido['polimedicacion'] {
  if (count >= 10) return 'Polimedicación excesiva (≥10)';
  if (count >= 5) return 'Polimedicación (≥5)';
  return 'No';
}

export function analyzeClinicalTextDeterministic(
  text: string,
  overrideMeds?: { nombre: string; dosis?: string }[]
): DeterministicAnalysisResult {
  const parametros = extractClinicalParameters(text);
  const medicamentos =
    overrideMeds && overrideMeds.length > 0
      ? enrichDetectedDrugs(overrideMeds)
      : detectDrugsFromText(text);

  const cargaAnticolinergica = calculateAnticholinergicBurden(medicamentos);
  const alertasDeterministicas: AlertaDeterministica[] = [];

  const normText = normalizeForMatch(text);
  const byCanonical = new Map<string, MedicamentoDetectado>();
  const catalogMatches: { med: MedicamentoDetectado; entry: DrugCatalogEntry }[] = [];

  for (const med of medicamentos) {
    const entry = findCatalogEntry(med.nombre);
    if (entry) {
      byCanonical.set(entry.canonical, med);
      catalogMatches.push({ med, entry });
    }
  }

  const byClass = (classes: string[]) =>
    catalogMatches.filter(({ entry }) => classes.includes(entry.clase));

  const ieca = byClass(['IECA']);
  const ara2 = byClass(['ARA-II']);
  const loopOrThiazide = byClass(['Diurético de asa', 'Tiazida']);
  const nsaids = byClass(['AINE', 'COX-2']);
  const bzds = byClass(['Benzodiacepina']);
  const ppis = byClass(['IBP']);
  const qtcDrugs = catalogMatches.filter(({ entry }) => entry.qtcRisk);

  const vfg = parametros.vfgEfectiva;
  const k = parametros.potasioMeqL;
  const edad = parametros.edad;

  // 1. Triple Whammy
  const hasSraa = ieca.length > 0 || ara2.length > 0;
  const hasDiuretic = loopOrThiazide.length > 0;
  const hasNsaid = nsaids.length > 0;
  if (hasSraa && hasDiuretic && hasNsaid) {
    const sraaName = (ieca[0] ?? ara2[0]).med.nombre;
    const diuName = loopOrThiazide[0].med.nombre;
    const nsaidName = nsaids[0].med.nombre;
    alertasDeterministicas.push({
      code: 'TRIPLE_WHAMMY',
      farmacos: `${sraaName} / ${diuName} / ${nsaidName}`,
      origen: 'Interacción',
      categoria: 'Interacción',
      prioridad: 'Alta',
      problema: `Triple Whammy con riesgo de lesión renal aguda${vfg !== null ? ` (VFG ${vfg} mL/min)` : ''}`,
      sugerencia: 'suspender AINE y controlar función renal y electrolitos',
      clasificacionPRM: 'Seguridad',
      criterioClinico: 'Interacción mayor / KDIGO 2024',
      fundamento: 'La combinación de IECA/ARA-II, diurético y AINE reduce sinérgicamente la presión de filtración glomerular y favorece falla renal aguda prerrenal.',
      monitoreo: 'Controlar creatinina/VFG, potasio sérico (K+) y balance hídrico en 7–14 días.',
      resumenRegla: `Triple Whammy (${sraaName} + ${diuName} + ${nsaidName})`,
      keywords: [
        normalizeForMatch(sraaName),
        normalizeForMatch(diuName),
        normalizeForMatch(nsaidName),
        'triple whammy',
      ],
    });
  }

  // 2. Bloqueo dual o duplicidad SRAA
  if (ieca.length > 0 && ara2.length > 0) {
    const f1 = ieca[0].med.nombre;
    const f2 = ara2[0].med.nombre;
    alertasDeterministicas.push({
      code: 'DUPLICIDAD_SRAA',
      farmacos: `${f1} / ${f2}`,
      origen: 'PRM',
      categoria: 'Duplicidad',
      prioridad: 'Alta',
      problema: 'Bloqueo dual SRAA con riesgo de hiperkalemia e hipotensión renal',
      sugerencia: 'suspender uno de los bloqueadores SRAA y controlar K+/Crea',
      clasificacionPRM: 'Seguridad',
      criterioClinico: 'KDIGO 2024 / STOPP v3',
      fundamento: 'El doble bloqueo del eje renina-angiotensina-aldosterona incrementa riesgo de hiperkalemia, hipotensión sintomática y deterioro renal sin beneficio adicional.',
      monitoreo: 'Controlar PA, creatinina/VFG y K+ a las 2–4 semanas tras ajuste.',
      resumenRegla: `Bloqueo dual SRAA (${f1} + ${f2})`,
      keywords: [normalizeForMatch(f1), normalizeForMatch(f2)],
    });
  } else if (ara2.length >= 2) {
    const f1 = ara2[0].med.nombre;
    const f2 = ara2[1].med.nombre;
    alertasDeterministicas.push({
      code: 'DUPLICIDAD_ARA2',
      farmacos: `${f1} / ${f2}`,
      origen: 'PRM',
      categoria: 'Duplicidad',
      prioridad: 'Alta',
      problema: 'Duplicidad terapéutica de ARA-II con mayor riesgo renal e hiperkalemia',
      sugerencia: 'mantener un solo ARA-II y conciliar receta vigente',
      clasificacionPRM: 'Seguridad',
      criterioClinico: 'Conciliación / STOPP v3',
      fundamento: 'Dos ARA-II concurrentes suelen reflejar prescripción duplicada entre niveles de atención y aumentan eventos adversos hemodinámicos y electrolíticos.',
      monitoreo: 'Controlar PA, creatinina/VFG y K+ en próximo control crónico.',
      resumenRegla: `Duplicidad ARA-II (${f1} + ${f2})`,
      keywords: [normalizeForMatch(f1), normalizeForMatch(f2)],
    });
  } else if (ieca.length >= 2) {
    const f1 = ieca[0].med.nombre;
    const f2 = ieca[1].med.nombre;
    alertasDeterministicas.push({
      code: 'DUPLICIDAD_IECA',
      farmacos: `${f1} / ${f2}`,
      origen: 'PRM',
      categoria: 'Duplicidad',
      prioridad: 'Alta',
      problema: 'Duplicidad terapéutica de IECA sin beneficio clínico adicional',
      sugerencia: 'mantener un solo IECA y conciliar receta vigente',
      clasificacionPRM: 'Seguridad',
      criterioClinico: 'Conciliación / STOPP v3',
      fundamento: 'El uso simultáneo de dos IECA duplica riesgo de hiperkalemia, tos, hipotensión y falla renal sin mejorar eficacia antihipertensiva.',
      monitoreo: 'Controlar PA, creatinina/VFG y K+ tras conciliar receta.',
      resumenRegla: `Duplicidad IECA (${f1} + ${f2})`,
      keywords: [normalizeForMatch(f1), normalizeForMatch(f2)],
    });
  }

  // 3. Duplicidad AINE / COX-2
  if (nsaids.length >= 2) {
    const f1 = nsaids[0].med.nombre;
    const f2 = nsaids[1].med.nombre;
    alertasDeterministicas.push({
      code: 'DUPLICIDAD_AINE',
      farmacos: `${f1} / ${f2}`,
      origen: 'PRM',
      categoria: 'Duplicidad',
      prioridad: 'Alta',
      problema: 'Duplicidad de AINEs con alto riesgo gastrointestinal y renal',
      sugerencia: 'suspender al menos uno y evaluar analgesia segura',
      clasificacionPRM: 'Seguridad',
      criterioClinico: 'Beers 2023 / STOPP v3',
      fundamento: 'Asociar dos antiinflamatorios multiplica riesgo de hemorragia digestiva alta, nefrotoxicidad y descompensación cardiovascular.',
      monitoreo: 'Vigilar síntomas gastrointestinales, PA y creatinina/VFG.',
      resumenRegla: `Duplicidad AINE (${f1} + ${f2})`,
      keywords: [normalizeForMatch(f1), normalizeForMatch(f2)],
    });
  }

  // 4. Duplicidad Benzodiacepinas
  if (bzds.length >= 2) {
    const f1 = bzds[0].med.nombre;
    const f2 = bzds[1].med.nombre;
    alertasDeterministicas.push({
      code: 'DUPLICIDAD_BZD',
      farmacos: `${f1} / ${f2}`,
      origen: 'PRM',
      categoria: 'Duplicidad',
      prioridad: 'Moderada',
      problema: 'Duplicidad de benzodiacepinas con riesgo de sedación y caídas',
      sugerencia: 'consolidar en un solo fármaco e iniciar desescalada gradual',
      clasificacionPRM: 'Seguridad',
      criterioClinico: 'Beers 2023 / STOPP v3',
      fundamento: 'El uso concurrente de benzodiacepinas potencia sedación diurna, deterioro psicomotor, caídas y riesgo de dependencia sin mejorar eficacia.',
      monitoreo: 'Evaluar somnolencia, caídas y plan de desprescripción progresiva (no suspender bruscamente).',
      resumenRegla: `Duplicidad BZD (${f1} + ${f2})`,
      keywords: [normalizeForMatch(f1), normalizeForMatch(f2)],
    });
  }

  // 5. Duplicidad IBP
  if (ppis.length >= 2) {
    const f1 = ppis[0].med.nombre;
    const f2 = ppis[1].med.nombre;
    alertasDeterministicas.push({
      code: 'DUPLICIDAD_IBP',
      farmacos: `${f1} / ${f2}`,
      origen: 'PRM',
      categoria: 'Duplicidad',
      prioridad: 'Moderada',
      problema: 'Duplicidad de inhibidores de bomba de protones sin indicación',
      sugerencia: 'mantener un solo IBP en dosis mínima efectiva',
      clasificacionPRM: 'Necesidad',
      criterioClinico: 'Conciliación / STOPP v3',
      fundamento: 'Prescribir dos IBP simultáneos carece de beneficio clínico y aumenta carga medicamentosa e interacciones innecesarias.',
      monitoreo: 'Confirmar indicación vigente de gastroprotección y duración estimada.',
      resumenRegla: `Duplicidad IBP (${f1} + ${f2})`,
      keywords: [normalizeForMatch(f1), normalizeForMatch(f2)],
    });
  }

  // 6. Metformina + ERC
  if (byCanonical.has('Metformina') && vfg !== null) {
    if (vfg < 30) {
      alertasDeterministicas.push({
        code: 'METFORMINA_ERC_G4',
        farmacos: 'Metformina',
        origen: 'PRM',
        categoria: 'Ajuste renal',
        prioridad: 'Alta',
        problema: `Contraindicada con VFG ${vfg} mL/min por riesgo de acidosis láctica`,
        sugerencia: 'suspender metformina y evaluar alternativa hipoglicemiante segura',
        clasificacionPRM: 'Seguridad',
        criterioClinico: 'KDIGO 2024 / FDA',
        fundamento: `Con VFG <30 mL/min (actual ${vfg} mL/min) disminuye la depuración renal de metformina y aumenta el riesgo de acidosis láctica asociada a metformina.`,
        monitoreo: 'Controlar glicemias/HbA1c tras ajuste y repetir VFG en 1–3 meses.',
        resumenRegla: `Metformina contraindicada (VFG ${vfg} mL/min)`,
        keywords: ['metformina'],
      });
    } else if (vfg < 45) {
      alertasDeterministicas.push({
        code: 'METFORMINA_ERC_G3B',
        farmacos: 'Metformina',
        origen: 'PRM',
        categoria: 'Ajuste renal',
        prioridad: 'Moderada',
        problema: `Con VFG ${vfg} mL/min requiere restricción de dosis renal`,
        sugerencia: 'limitar dosis máxima a 1000 mg/día y controlar VFG',
        clasificacionPRM: 'Seguridad',
        criterioClinico: 'KDIGO 2024',
        fundamento: `En ERC estadio G3b (VFG ${vfg} mL/min) se recomienda no iniciar y reducir dosis máxima a 1000 mg/día con vigilancia estrecha.`,
        monitoreo: 'Controlar VFG cada 3–6 meses y suspender ante deshidratación o deterioro agudo.',
        resumenRegla: `Metformina ajuste renal (VFG ${vfg} mL/min)`,
        keywords: ['metformina'],
      });
    }
  }

  // 7. Glibenclamida + adulto mayor / ERC
  if (byCanonical.has('Glibenclamida') && ((vfg !== null && vfg < 60) || (edad !== null && edad >= 65))) {
    const context =
      vfg !== null && vfg < 60 && edad !== null && edad >= 65
        ? `en paciente ${edad} años con VFG ${vfg} mL/min`
        : vfg !== null && vfg < 60
          ? `con VFG ${vfg} mL/min`
          : `en adulto mayor de ${edad} años`;
    alertasDeterministicas.push({
      code: 'GLIBENCLAMIDA_BEERS_ERC',
      farmacos: 'Glibenclamida',
      origen: 'PRM',
      categoria: 'Beers/STOPP',
      prioridad: 'Alta',
      problema: `Alto riesgo de hipoglicemia prolongada ${context}`,
      sugerencia: 'suspender glibenclamida y evaluar alternativa con menor riesgo hipoglicémico',
      clasificacionPRM: 'Seguridad',
      criterioClinico: 'Beers 2023 / STOPP v3',
      fundamento: 'Glibenclamida tiene metabolitos activos de eliminación renal y vida media larga, produciendo hipoglicemias severas y prolongadas en adultos mayores o ERC.',
      monitoreo: 'Monitorear glicemias capilares y ajustar meta HbA1c según fragilidad.',
      resumenRegla: `Glibenclamida Beers/STOPP (${context})`,
      keywords: ['glibenclamida'],
    });
  }

  // 8. AINE/COX-2 + ERC (si no ya cubierto por Triple Whammy)
  if (hasNsaid && vfg !== null && vfg < 45 && !(hasSraa && hasDiuretic)) {
    const nsaidName = nsaids[0].med.nombre;
    alertasDeterministicas.push({
      code: 'AINE_ERC',
      farmacos: nsaidName,
      origen: 'PRM',
      categoria: 'Ajuste renal',
      prioridad: 'Alta',
      problema: `Riesgo de progresión de daño renal con VFG ${vfg} mL/min`,
      sugerencia: 'suspender AINE y considerar alternativa analgésica no nefrotóxica',
      clasificacionPRM: 'Seguridad',
      criterioClinico: 'KDIGO 2024 / Beers 2023',
      fundamento: `Los AINEs/COX-2 inhiben prostaglandinas vasodilatadoras renales y empeoran la función glomerular, especialmente con VFG ${vfg} mL/min.`,
      monitoreo: 'Controlar creatinina/VFG, K+ y PA si se requirió uso agudo.',
      resumenRegla: `${nsaidName} en ERC (VFG ${vfg} mL/min)`,
      keywords: [normalizeForMatch(nsaidName)],
    });
  }

  // 9. Espironolactona + hiperkalemia o ERC grave
  if (byCanonical.has('Espironolactona') && ((k !== null && k >= 5.2) || (vfg !== null && vfg < 30))) {
    const reasons: string[] = [];
    if (k !== null && k >= 5.2) reasons.push(`K+ ${k} mEq/L`);
    if (vfg !== null && vfg < 30) reasons.push(`VFG ${vfg} mL/min`);
    alertasDeterministicas.push({
      code: 'ESPIRONOLACTONA_SEGURIDAD',
      farmacos: 'Espironolactona',
      origen: 'PRM',
      categoria: 'Seguridad',
      prioridad: 'Alta',
      problema: `Alto riesgo de hiperkalemia grave (${reasons.join(', ')})`,
      sugerencia: 'suspender espironolactona y controlar K+ y creatinina seriados',
      clasificacionPRM: 'Seguridad',
      criterioClinico: 'KDIGO 2024 / Seguridad',
      fundamento: 'Los antagonistas de mineralocorticoides reducen la excreción renal de potasio y exponen a arritmias graves ante hiperkalemia o ERC avanzada.',
      monitoreo: 'Controlar K+ sérico y función renal dentro de 3–7 días según valor basal.',
      resumenRegla: `Espironolactona alerta (${reasons.join(', ')})`,
      keywords: ['espironolactona'],
    });
  }

  // 10. Nitrofurantoína + ERC <30
  if (byCanonical.has('Nitrofurantoína') && vfg !== null && vfg < 30) {
    alertasDeterministicas.push({
      code: 'NITROFURANTOINA_ERC',
      farmacos: 'Nitrofurantoína',
      origen: 'PRM',
      categoria: 'Ajuste renal',
      prioridad: 'Alta',
      problema: `Ineficaz y con riesgo de toxicidad con VFG ${vfg} mL/min`,
      sugerencia: 'suspender nitrofurantoína y elegir antibiótico según función renal',
      clasificacionPRM: 'Efectividad',
      criterioClinico: 'Beers 2023 / Ajuste renal',
      fundamento: `Con VFG <30 mL/min (actual ${vfg} mL/min) nitrofurantoína alcanza concentraciones urinarias insuficientes y aumenta riesgo de neuropatía y toxicidad pulmonar.`,
      monitoreo: 'Revisar urocultivo/antibiograma y respuesta clínica con esquema alternativo.',
      resumenRegla: `Nitrofurantoína contraindicada (VFG ${vfg} mL/min)`,
      keywords: ['nitrofurantoina'],
    });
  }

  // 11. Digoxina + ERC / adulto mayor
  const digoxina = byCanonical.get('Digoxina');
  if (digoxina && ((vfg !== null && vfg < 50) || (edad !== null && edad >= 75))) {
    const doseMg = parseNumericMgDose(digoxina.dosis);
    const isHigh = (vfg !== null && vfg < 30) || (doseMg !== null && doseMg >= 0.25);
    const detail =
      vfg !== null && vfg < 50
        ? `Riesgo de intoxicación digitálica con VFG ${vfg} mL/min`
        : `Dosis potencialmente excesiva en adulto mayor (${edad} años)`;
    alertasDeterministicas.push({
      code: 'DIGOXINA_ERC',
      farmacos: 'Digoxina',
      origen: 'PRM',
      categoria: 'Ajuste renal',
      prioridad: isHigh ? 'Alta' : 'Moderada',
      problema: detail,
      sugerencia: 'reducir dosis (≤0.125 mg/día) y evaluar digoxinemia y K+',
      clasificacionPRM: 'Seguridad',
      criterioClinico: 'Beers 2023 / Ajuste renal',
      fundamento: 'Digoxina tiene margen terapéutico estrecho y eliminación mayoritariamente renal; dosis ≥0.25 mg/día en adulto mayor o ERC predisponen a toxicidad.',
      monitoreo: 'Vigilar FC, K+, función renal y síntomas de intoxicación digitálica.',
      resumenRegla: `Digoxina ajuste renal/edad${doseMg !== null ? ` (${doseMg} mg)` : ''}`,
      keywords: ['digoxina'],
    });
  }

  // 12. Carga anticolinérgica alta (ACB >= 3)
  if (cargaAnticolinergica.puntajeTotal >= 3) {
    const contribNames = cargaAnticolinergica.farmacosContribuyentes.map((c) => c.nombre);
    const isOlder = edad !== null && edad >= 65;
    alertasDeterministicas.push({
      code: 'CARGA_ANTICOLINERGICA_ALTA',
      farmacos: contribNames.slice(0, 3).join(' / '),
      origen: 'PRM',
      categoria: 'Beers/STOPP',
      prioridad: isOlder ? 'Alta' : 'Moderada',
      problema: `Carga anticolinérgica alta (ACB ${cargaAnticolinergica.puntajeTotal}) con riesgo de delirium y caídas`,
      sugerencia: 'desprescribir o rotar fármacos anticolinérgicos por alternativas seguras',
      clasificacionPRM: 'Seguridad',
      criterioClinico: 'Escala ACB / Beers 2023',
      fundamento: `Puntaje acumulado ACB ${cargaAnticolinergica.puntajeTotal} (${contribNames.join(', ')}) se asocia a mayor riesgo de caídas, confusión, retención urinaria y deterioro cognitivo.`,
      monitoreo: 'Reevaluar sedación, caídas, constipación y funcionalidad cognitiva en control.',
      resumenRegla: `Carga anticolinérgica alta ACB ${cargaAnticolinergica.puntajeTotal} (${contribNames.join(', ')})`,
      keywords: contribNames.map(normalizeForMatch),
    });
  }

  // 13. Riesgo QTc aditivo
  if (qtcDrugs.length >= 2) {
    const f1 = qtcDrugs[0].med.nombre;
    const f2 = qtcDrugs[1].med.nombre;
    alertasDeterministicas.push({
      code: 'QTC_ADITIVO',
      farmacos: `${f1} / ${f2}`,
      origen: 'Interacción',
      categoria: 'Interacción',
      prioridad: 'Alta',
      problema: `Riesgo de prolongación QTc y arritmia ventricular${parametros.qtcMs !== null ? ` (QTc basal ${parametros.qtcMs} ms)` : ''}`,
      sugerencia: 'evitar asociación o monitorear ECG seriado y electrolitos (K+/Mg2+)',
      clasificacionPRM: 'Seguridad',
      criterioClinico: 'Interacción mayor / CredibleMeds',
      fundamento: 'Dos fármacos con potencial proarrítmico suman efecto bloqueador IKr y aumentan riesgo de torsades de pointes, especialmente si QTc basal ≥470 ms.',
      monitoreo: 'Realizar ECG de control (QTc) y corregir K+/Mg2+ si no puede evitarse.',
      resumenRegla: `Riesgo QTc aditivo (${f1} + ${f2})`,
      keywords: [normalizeForMatch(f1), normalizeForMatch(f2), 'qtc'],
    });
  } else if (qtcDrugs.length === 1 && parametros.qtcMs !== null && parametros.qtcMs >= 470) {
    const f1 = qtcDrugs[0].med.nombre;
    alertasDeterministicas.push({
      code: 'QTC_BASAL_PROLONGADO',
      farmacos: f1,
      origen: 'PRM',
      categoria: 'Seguridad',
      prioridad: 'Alta',
      problema: `Fármaco proarrítmico con QTc basal prolongado (${parametros.qtcMs} ms)`,
      sugerencia: 'revaluar necesidad clínica, corregir K+/Mg2+ y controlar ECG',
      clasificacionPRM: 'Seguridad',
      criterioClinico: 'CredibleMeds / Seguridad',
      fundamento: `Con QTc basal de ${parametros.qtcMs} ms, mantener fármacos que prolongan la repolarización incrementa riesgo de arritmia ventricular.`,
      monitoreo: 'Controlar ECG seriado y electrolitos plasmáticos (K+/Mg2+).',
      resumenRegla: `${f1} con QTc basal prolongado (${parametros.qtcMs} ms)`,
      keywords: [normalizeForMatch(f1), 'qtc'],
    });
  }

  // Datos faltantes críticos sugeridos
  const datosFaltantes: string[] = [];
  const hasRenalSensitive = catalogMatches.some(({ entry }) => entry.renalSensitive);
  const hasPotassiumSensitive = catalogMatches.some(({ entry }) => entry.potassiumSensitive);
  const hasAvk = catalogMatches.some(({ entry }) => entry.clase === 'AVK');
  const hasHypoglycemic = catalogMatches.some(({ entry }) => entry.hypoglycemic);
  const hasBeersDrug = catalogMatches.some(({ entry }) => entry.beersOlderAdult);
  const mentionsGlycemia = /\b(?:hba1c|a1c|glicemia|glucemia|hemoglucotest|hgt)\b/.test(normText);

  if (hasRenalSensitive && parametros.vfgEfectiva === null && parametros.creatininaMgDl === null) {
    datosFaltantes.push('Función renal (creatinina/VFG) para ajustar fármacos de eliminación renal');
  }
  if (hasPotassiumSensitive && parametros.potasioMeqL === null) {
    datosFaltantes.push('Potasio sérico (K+) por uso de IECA/ARA-II, diurético, AINE o digoxina');
  }
  if (hasAvk && parametros.inr === null) {
    datosFaltantes.push('INR reciente por terapia anticoagulante con AVK');
  }
  if (hasHypoglycemic && !mentionsGlycemia) {
    datosFaltantes.push('HbA1c o glicemias recientes para evaluar metas e hipoglicemias');
  }
  if (qtcDrugs.length >= 2 && parametros.qtcMs === null) {
    datosFaltantes.push('ECG/QTc basal por combinación de fármacos que prolongan QT');
  }
  if (hasBeersDrug && parametros.edad === null) {
    datosFaltantes.push('Edad del paciente para aplicar criterios Beers/STOPP');
  }

  const totalMedicamentos = medicamentos.length;

  return {
    perfilBase: {
      medicamentos,
      totalMedicamentos,
      polimedicacion: classifyPolymedication(totalMedicamentos),
      parametros,
      cargaAnticolinergica,
      datosFaltantes,
      reglasDeterministicasActivadas: alertasDeterministicas.map((a) => a.resumenRegla),
    },
    alertasDeterministicas,
  };
}

/**
 * Construye el resumen determinístico compacto para inyectar en el prompt de Gemini.
 */
export function buildDeterministicPromptContext(
  analysis: DeterministicAnalysisResult
): string {
  const { parametros, cargaAnticolinergica, totalMedicamentos, polimedicacion } =
    analysis.perfilBase;

  const parts: string[] = [];
  if (parametros.edad !== null) parts.push(`Edad: ${parametros.edad} años`);
  if (parametros.sexo !== null) parts.push(`Sexo: ${parametros.sexo === 'F' ? 'Femenino' : 'Masculino'}`);
  if (parametros.pesoKg !== null) parts.push(`Peso: ${parametros.pesoKg} kg`);
  if (parametros.creatininaMgDl !== null) parts.push(`Creatinina: ${parametros.creatininaMgDl} mg/dL`);
  if (parametros.vfgDocumentada !== null) {
    parts.push(`VFG documentada: ${parametros.vfgDocumentada} mL/min (${parametros.estadioERC})`);
  } else if (parametros.vfgCkdEpi !== null) {
    parts.push(`VFG calculada CKD-EPI 2021: ${parametros.vfgCkdEpi} mL/min (${parametros.estadioERC})`);
  }
  if (parametros.crClCockcroftGault !== null) {
    parts.push(`CrCl Cockcroft-Gault: ${parametros.crClCockcroftGault} mL/min`);
  }
  if (parametros.potasioMeqL !== null) parts.push(`K+: ${parametros.potasioMeqL} mEq/L`);
  if (parametros.hba1cPct !== null) parts.push(`HbA1c: ${parametros.hba1cPct}%`);
  if (parametros.inr !== null) parts.push(`INR: ${parametros.inr}`);
  if (parametros.qtcMs !== null) parts.push(`QTc: ${parametros.qtcMs} ms`);
  if (parametros.pa !== null) parts.push(`PA: ${parametros.pa} mmHg`);

  const acbDetail =
    cargaAnticolinergica.farmacosContribuyentes.length > 0
      ? cargaAnticolinergica.farmacosContribuyentes
          .map((f) => `${f.nombre} (${f.puntaje})`)
          .join(', ')
      : 'sin fármacos anticolinérgicos catalogados';

  const rulesBlock =
    analysis.alertasDeterministicas.length > 0
      ? analysis.alertasDeterministicas
          .map((a) => `- [${a.prioridad}] ${a.farmacos} (${a.categoria}): ${a.problema}.`)
          .join('\n')
      : '- Ninguna alerta dura determinística activada.';

  return [
    `Parámetros objetivos detectados: ${parts.length > 0 ? parts.join(' | ') : 'Sin parámetros cuantitativos extraídos'}`,
    `Conteo de fármacos catalogados: ${totalMedicamentos} (${polimedicacion})`,
    `Carga anticolinérgica (ACB): ${cargaAnticolinergica.puntajeTotal} — ${cargaAnticolinergica.nivel} [${acbDetail}]`,
    `Alertas determinísticas activadas:\n${rulesBlock}`,
  ].join('\n');
}
