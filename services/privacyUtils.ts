export type SensitiveDataType = 'rut' | 'nombre' | 'ficha' | 'telefono' | 'email';

export interface SensitiveDataSummaryItem {
  type: SensitiveDataType;
  label: string;
  count: number;
}

export interface AnonymizeResult {
  anonymizedText: string;
  replacementsCount: number;
  items: SensitiveDataSummaryItem[];
}

const LABELS: Record<SensitiveDataType, string> = {
  rut: 'RUT',
  nombre: 'nombre',
  ficha: 'ficha',
  telefono: 'teléfono',
  email: 'correo',
};

const NON_NAME_STARTERS = new Set([
  'femenino',
  'femenina',
  'masculino',
  'masculina',
  'hombre',
  'mujer',
  'varon',
  'varón',
  'adulto',
  'adulta',
  'mayor',
  'cronico',
  'crónico',
  'cronica',
  'crónica',
  'pediatrico',
  'pediátrico',
  'pediatrica',
  'pediátrica',
  'gestante',
  'embarazada',
  'de',
  'del',
  'con',
  'sin',
  'en',
  'por',
  'que',
  'se',
  'acude',
  'consulta',
  'refiere',
  'presenta',
  'ingresa',
  'control',
  'polimedicado',
  'polimedicada',
  'hipertenso',
  'hipertensa',
  'diabetico',
  'diabético',
  'diabetica',
  'diabética',
  'anos',
  'años',
]);

// Matches Chilean RUT/RUN formats:
// - 12.345.678-9 / 9.876.543-K
// - 12345678-9 / 9876543-k (7 or 8 digits + hyphen + DV)
// - Optional prefix "RUT:" / "RUN:" followed by digits + hyphen + DV
const RUT_WITH_DOTS_REGEX =
  /\b(?:\d{1,2}\.\d{3}\.\d{3})-[0-9kK]\b/g;

const RUT_NO_DOTS_REGEX =
  /(?<!\d[-/])\b(\d{7,8}-[0-9kK])\b(?![-/]\d)/g;

const RUT_LABELED_REGEX =
  /\b(RUT|RUN)\s*[:#]?\s*(\d{1,2}\.?\d{3}\.?\d{3}\s*-\s*[0-9kK]|\d{7,8}\s*-\s*[0-9kK])\b/gi;

// Matches email addresses
const EMAIL_REGEX =
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

// Matches Chilean phone numbers (with +56, labeled fono/tel/cel, or mobile 9 XXXX XXXX)
const PHONE_PLUS56_REGEX =
  /(?<!\w)\+56[\s-]?(?:9|2|[3-7]\d)[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g;

const PHONE_LABELED_REGEX =
  /\b(Fono|Tel[eé]fono|Tel|Cel(?:ular)?|Contacto)\s*[:#]\s*(\+?56[\s-]?)?(\d[\s-]?){8,9}\b/gi;

const PHONE_MOBILE_CHILE_REGEX =
  /(?<!\d)(9[\s-]\d{4}[\s-]\d{4})(?!\d)/g;

// Matches clinical record / chart identifiers: "Ficha: 448219", "N° ficha clínica: A-1234"
const FICHA_REGEX =
  /((?:N[°ºo.]?\s*)?Ficha(?:\s+cl[ií]nica)?\s*[:#]\s*)([A-Za-z0-9-]{3,20})/gi;

// Matches explicit labeled names: "Nombre: Juan Pérez Soto", "Nombre completo: ...", "Usuario: ...", "Paciente: María González"
// Excludes clinical/demographic descriptions like "Paciente: femenino 78 años" or "Paciente femenino 78 años"
const LABELED_NAME_REGEX =
  /((?:Nombre(?:\s+(?:completo|del\s+paciente))?|Usuario|Paciente)\s*:\s*)([^\n,;.|/()0-9]+)/gi;

function isLikelyPersonName(rawCandidate: string): boolean {
  const candidate = rawCandidate.trim();
  if (!candidate || candidate.length < 3) return false;
  if (/^\[(?:NOMBRE|PACIENTE|USUARIO)\]$/i.test(candidate)) return false;

  const words = candidate.split(/\s+/).filter(Boolean);
  if (words.length < 2 || words.length > 6) return false;

  const firstLower = words[0].toLowerCase().replace(/[.:;]+$/, '');
  if (NON_NAME_STARTERS.has(firstLower)) return false;

  // Every token should look like a name/particle (letters, accents, hyphens, apostrophes)
  const validTokens = words.every((w) => /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü'-]+$/.test(w));
  if (!validTokens) return false;

  // Exclude sequences made entirely of lowercase words that are not connectors
  const connectors = new Set(['de', 'del', 'la', 'las', 'los', 'y']);
  const significantWords = words.filter((w) => !connectors.has(w.toLowerCase()));
  if (significantWords.length < 2) return false;

  return true;
}

function processText(text: string): AnonymizeResult {
  const counts: Record<SensitiveDataType, number> = {
    rut: 0,
    nombre: 0,
    ficha: 0,
    telefono: 0,
    email: 0,
  };

  let anonymized = text;

  // 1. Emails
  anonymized = anonymized.replace(EMAIL_REGEX, () => {
    counts.email += 1;
    return '[EMAIL]';
  });

  // 2. Explicit labeled names (preserving label)
  anonymized = anonymized.replace(LABELED_NAME_REGEX, (fullMatch, label: string, value: string) => {
    if (!isLikelyPersonName(value)) {
      return fullMatch;
    }
    const trailingSpaces = value.match(/\s+$/)?.[0] ?? '';
    counts.nombre += 1;
    return `${label}[NOMBRE]${trailingSpaces}`;
  });

  // 3. Clinical chart / ficha number (preserving label)
  anonymized = anonymized.replace(FICHA_REGEX, (fullMatch, label: string, value: string) => {
    if (/^\[FICHA\]$/i.test(value.trim())) {
      return fullMatch;
    }
    counts.ficha += 1;
    return `${label}[FICHA]`;
  });

  // 4. RUT / RUN (labeled first, then dots, then plain 7-8 digits + hyphen + DV)
  anonymized = anonymized.replace(RUT_LABELED_REGEX, (_match, prefix: string) => {
    counts.rut += 1;
    return `${prefix}: [RUT]`;
  });

  anonymized = anonymized.replace(RUT_WITH_DOTS_REGEX, () => {
    counts.rut += 1;
    return '[RUT]';
  });

  anonymized = anonymized.replace(RUT_NO_DOTS_REGEX, () => {
    counts.rut += 1;
    return '[RUT]';
  });

  // 5. Phone numbers
  anonymized = anonymized.replace(PHONE_PLUS56_REGEX, () => {
    counts.telefono += 1;
    return '[TELEFONO]';
  });

  anonymized = anonymized.replace(PHONE_LABELED_REGEX, (_match, label: string) => {
    counts.telefono += 1;
    return `${label}: [TELEFONO]`;
  });

  anonymized = anonymized.replace(PHONE_MOBILE_CHILE_REGEX, () => {
    counts.telefono += 1;
    return '[TELEFONO]';
  });

  const order: SensitiveDataType[] = ['rut', 'nombre', 'ficha', 'telefono', 'email'];
  const items: SensitiveDataSummaryItem[] = order
    .filter((type) => counts[type] > 0)
    .map((type) => ({
      type,
      label: LABELS[type],
      count: counts[type],
    }));

  const replacementsCount = items.reduce((acc, item) => acc + item.count, 0);

  return {
    anonymizedText: anonymized,
    replacementsCount,
    items,
  };
}

export function detectSensitiveData(text: string): SensitiveDataSummaryItem[] {
  if (!text || !text.trim()) return [];
  return processText(text).items;
}

export function anonymizeClinicalText(text: string): AnonymizeResult {
  if (!text || !text.trim()) {
    return { anonymizedText: text, replacementsCount: 0, items: [] };
  }
  return processText(text);
}

export function formatSensitiveSummary(items: SensitiveDataSummaryItem[]): string {
  return items
    .map((item) => {
      const plural =
        item.count === 1
          ? item.label
          : item.label === 'RUT'
            ? 'RUT'
            : item.label.endsWith('s')
              ? item.label
              : `${item.label}s`;
      return `${item.count} ${plural}`;
    })
    .join(', ');
}
