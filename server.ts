import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '10mb' }));

// Initialize GoogleGenAI server-side with User-Agent header
const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || '';
const ai = new GoogleGenAI({
  apiKey: apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const PRIMARY_MODEL = 'gemini-3.8-flash';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

app.post('/api/detect-prm', async (req, res) => {
  try {
    const { medicalEvolution } = req.body;
    if (!medicalEvolution || typeof medicalEvolution !== 'string' || !medicalEvolution.trim()) {
      return res.status(400).json({ error: 'La evolución médica es requerida.' });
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
    try {
      response = await ai.models.generateContent({
        model: PRIMARY_MODEL,
        contents: prompt,
        config,
      });
    } catch (primaryErr: any) {
      console.warn(`Primary model ${PRIMARY_MODEL} failed, falling back to ${FALLBACK_MODEL}:`, primaryErr?.message);
      response = await ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents: prompt,
        config,
      });
    }

    const text = response.text || '{}';
    const parsed = JSON.parse(text);

    return res.json({
      resumenRapido: parsed.resumenRapido || '',
      hallazgos: Array.isArray(parsed.hallazgos) ? parsed.hallazgos : [],
    });
  } catch (error: any) {
    console.error('Error in detect-prm:', error);
    return res.status(500).json({
      error: error?.message || 'Error al procesar el análisis con Gemini en el servidor.',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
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
    console.log(`Server listening on port ${port}`);
  });
}

startServer();
