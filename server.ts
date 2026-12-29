import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '1mb' }));

// Initialize GoogleGenAI server-side with User-Agent header (AI Studio compatible)
const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || '';
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const PRIMARY_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite';
const TERTIARY_FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const MODEL_CANDIDATES = Array.from(
  new Set([PRIMARY_MODEL, FALLBACK_MODEL, TERTIARY_FALLBACK_MODEL].map((m) => m.trim()).filter(Boolean))
);

const MAX_EVOLUTION_LENGTH = 30000;
const REQUEST_TIMEOUT_MS = 45000;

const ALLOWED_PRIORITIES = new Set(['Alta', 'Moderada', 'Baja']);
const ALLOWED_CATEGORIES = new Set([
  'Ajuste renal',
  'Beers/STOPP',
  'Interacción',
  'Seguridad',
  'Duplicidad',
  'Dosis',
  'Necesidad',
  'Efectividad',
]);
const PRIORITY_RANK: Record<string, number> = {
  Alta: 0,
  Moderada: 1,
  Baja: 2,
};

function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fencedMatch ? fencedMatch[1].trim() : trimmed;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Tiempo de espera agotado al consultar el servicio clínico de IA.'));
    }, timeoutMs);
    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function sanitizeFindings(rawHallazgos: unknown) {
  if (!Array.isArray(rawHallazgos)) return [];

  return rawHallazgos
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => {
      const farmacos = typeof item.farmacos === 'string' ? item.farmacos.trim() : '';
      const problema = typeof item.problema === 'string' ? item.problema.trim() : '';
      const sugerencia = typeof item.sugerencia === 'string' ? item.sugerencia.trim() : '';
      const origen = item.origen === 'Interacción' ? 'Interacción' : 'PRM';
      const rawCategoria = typeof item.categoria === 'string' ? item.categoria.trim() : '';
      const categoria = ALLOWED_CATEGORIES.has(rawCategoria)
        ? rawCategoria
        : origen === 'Interacción'
          ? 'Interacción'
          : 'Seguridad';
      const rawPrioridad = typeof item.prioridad === 'string' ? item.prioridad.trim() : '';
      const prioridad = ALLOWED_PRIORITIES.has(rawPrioridad) ? rawPrioridad : 'Moderada';

      return { farmacos, origen, categoria, prioridad, problema, sugerencia };
    })
    .filter((item) => item.farmacos.length > 0 || item.problema.length > 0)
    .sort((a, b) => (PRIORITY_RANK[a.prioridad] ?? 1) - (PRIORITY_RANK[b.prioridad] ?? 1))
    .map((item, idx) => ({
      id: `hal-${idx + 1}`,
      farmacos: item.farmacos || 'No especificado',
      origen: item.origen,
      categoria: item.categoria,
      prioridad: item.prioridad,
      problema: item.problema,
      sugerencia: item.sugerencia,
    }));
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasApiKey: Boolean(apiKey),
    primaryModel: PRIMARY_MODEL,
  });
});

app.post('/api/detect-prm', async (req, res) => {
  try {
    if (!apiKey) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY no está configurada en el servidor.',
      });
    }

    const { medicalEvolution } = req.body ?? {};
    if (!medicalEvolution || typeof medicalEvolution !== 'string' || !medicalEvolution.trim()) {
      return res.status(400).json({ error: 'La evolución médica es requerida.' });
    }

    if (medicalEvolution.length > MAX_EVOLUTION_LENGTH) {
      return res.status(400).json({
        error: `La evolución médica excede el máximo permitido (${MAX_EVOLUTION_LENGTH} caracteres).`,
      });
    }

    const prompt = `Realiza una REVISIÓN DE LA MEDICACIÓN SIN ENTREVISTA orientada a Atención Primaria de Salud (APS) y pacientes crónicos polimedicados a partir de la siguiente evolución médica / receta.

ALCANCE CLÍNICO ESTRICTO (SOLO LO DOCUMENTADO EN FICHA):
- Evalúa exclusivamente criterios objetivos presentes en la evolución, laboratorios, edad, diagnósticos y fármacos indicados.
- NO asumas ni especules sobre adherencia, automedicación no descrita, horarios no documentados ni síntomas que no aparezcan en el texto.
- Evalúa sistemáticamente:
  1. Ajuste renal (VFG/creatinina/ERC: p.ej. metformina, glibenclamida, AINEs, digoxina, gabapentinoides, DOACs, ahorradores de potasio).
  2. Criterios Beers / STOPP-START en adulto mayor (p.ej. sulfonilureas de vida media larga como glibenclamida, benzodiacepinas, anticolinérgicos, AINEs crónicos, IBP >8 semanas sin indicación clara, riesgo de caídas o hipoglicemia, cascadas terapéuticas).
  3. Otros PRM objetivos: Duplicidad terapéutica, Dosis inadecuada, Seguridad/Contraindicación, Necesidad (sin indicación o falta terapia esencial), Efectividad.
  4. Interacciones farmacológicas clínicamente relevantes (moderadas o graves con acción clínica concreta). Omite interacciones triviales o teóricas sin manejo práctico.

REGLA ANTI-DUPLICACIÓN (CRÍTICA):
- Entrega UNA ÚNICA lista unificada llamada "hallazgos" ordenada de mayor a menor prioridad clínica (Alta -> Moderada -> Baja).
- CADA problema clínico debe aparecer UNA SOLA VEZ. Si el problema es una interacción entre dos fármacos (ej. Enalapril/Espironolactona -> hiperkalemia, o Amiodarona/Claritromicina -> prolongación QTc), regístralo únicamente una vez con origen "Interacción" y categoria "Interacción", sin repetirlo además como PRM por separado.

REGLAS DE BREVEDAD ULTRA-RESUMIDA (1 LÍNEA POR HALLAZGO):
- "problema": frase clínica ultra-directa de máximo 14 palabras explicando el riesgo o problema objetivo (incluyendo dato de laboratorio/edad si consta).
- "sugerencia": acción clínica concreta de máximo 12 palabras, iniciando con verbo en infinitivo (ej. "suspender y evaluar alternativa analgésica", "reducir dosis y controlar K+/Crea"). NO incluyas "Se sugiere", "Recomendación:" ni "Manejo:".
- Sin asteriscos, sin comillas, sin texto de relleno.

EVOLUCIÓN MÉDICA / NOTA CLÍNICA:
${medicalEvolution.trim()}
`;

    const config = {
      systemInstruction: `Eres un químico farmacéutico clínico especialista en Atención Primaria (APS), farmacovigilancia, ajuste renal y criterios Beers/STOPP en adultos mayores polimedicados. Realizas revisiones de medicación sin entrevista con precisión clínica máxima, cero duplicaciones y redacción ultra-concisa lista para ficha clínica electrónica.`,
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          resumenRapido: {
            type: Type.STRING,
            description: 'Síntesis en 1 frase breve con foco clínico de los hallazgos encontrados.',
          },
          hallazgos: {
            type: Type.ARRAY,
            description: 'Lista unificada y priorizada de PRM e interacciones sin duplicaciones.',
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                farmacos: {
                  type: Type.STRING,
                  description: 'Fármaco involucrado (ej: Metformina) o par separado por barra si es interacción o duplicidad (ej: Enalapril / Espironolactona).',
                },
                origen: {
                  type: Type.STRING,
                  enum: ['PRM', 'Interacción'],
                  description: 'PRM para problemas individuales/renales/Beers/duplicidad o Interacción para interacciones fármaco-fármaco.',
                },
                categoria: {
                  type: Type.STRING,
                  enum: [
                    'Ajuste renal',
                    'Beers/STOPP',
                    'Interacción',
                    'Seguridad',
                    'Duplicidad',
                    'Dosis',
                    'Necesidad',
                    'Efectividad',
                  ],
                  description: 'Categoría clínica exacta del hallazgo.',
                },
                prioridad: {
                  type: Type.STRING,
                  enum: ['Alta', 'Moderada', 'Baja'],
                },
                problema: {
                  type: Type.STRING,
                  description: 'Riesgo o problema clínico objetivo en una frase muy breve (máx. 14 palabras).',
                },
                sugerencia: {
                  type: Type.STRING,
                  description: 'Conducta concreta en infinitivo (máx. 12 palabras), sin anteponer "Se sugiere" ni "Recomendación:".',
                },
              },
              required: ['farmacos', 'origen', 'categoria', 'prioridad', 'problema', 'sugerencia'],
            },
          },
        },
        required: ['resumenRapido', 'hallazgos'],
      },
    };

    let response;
    let lastError: unknown = null;

    for (const model of MODEL_CANDIDATES) {
      try {
        response = await withTimeout(
          ai.models.generateContent({
            model,
            contents: prompt,
            config,
          }),
          REQUEST_TIMEOUT_MS
        );
        lastError = null;
        break;
      } catch (err: any) {
        lastError = err;
        console.warn(`Model ${model} failed:`, err?.message || err);
      }
    }

    if (!response) {
      throw lastError || new Error('No fue posible obtener respuesta de los modelos de IA.');
    }

    const rawText = extractJsonText(response.text || '{}');
    let parsed: Record<string, unknown>;
    try {
      const jsonValue = JSON.parse(rawText);
      parsed = jsonValue && typeof jsonValue === 'object' ? (jsonValue as Record<string, unknown>) : {};
    } catch {
      console.error('Invalid JSON returned by Gemini model.');
      return res.status(502).json({
        error: 'El servicio de IA devolvió una respuesta con formato inválido. Intenta nuevamente.',
      });
    }

    const hallazgos = sanitizeFindings(parsed.hallazgos);
    const resumenRapido = typeof parsed.resumenRapido === 'string' ? parsed.resumenRapido.trim() : '';

    return res.json({
      resumenRapido,
      hallazgos,
    });
  } catch (error: any) {
    console.error('Error in detect-prm:', error?.message || error);
    const isTimeout =
      typeof error?.message === 'string' && error.message.toLowerCase().includes('tiempo de espera');
    return res.status(isTimeout ? 504 : 500).json({
      error: isTimeout
        ? error.message
        : 'Error al procesar el análisis con Gemini en el servidor. Intenta nuevamente.',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    if (!apiKey) {
      console.warn('Warning: GEMINI_API_KEY is not set. /api/detect-prm will return HTTP 503 until configured.');
    }
    console.log(`Server listening on port ${port} (primary model: ${PRIMARY_MODEL})`);
  });
}

startServer();
