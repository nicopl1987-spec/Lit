import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const LANG_NAMES: Record<string, string> = {
  en: 'English',
  ru: 'Russian',
  de: 'German',
  fr: 'French',
  es: 'Spanish',
  it: 'Italian',
  auto: 'the source language',
};

interface TranslateRequestBody {
  mode?: 'word' | 'paragraph';
  word?: string;
  sentence?: string;
  text?: string;
  sourceLang?: string;
  targetLang?: string;
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

async function createWithRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ECONNRESET') ||
        msg.includes('fetch failed');
      if (!isTransient || i === retries) throw err;
      await new Promise((r) => setTimeout(r, 350 * (i + 1)));
    }
  }
  throw lastError;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid')) {
    return {
      status: 401,
      message: 'Неверный ключ Gemini API. Проверьте настройки секретов.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Доступ к API перевода запрещён. Проверьте ключ в Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Превышен лимит запросов к API перевода. Попробуйте через минуту.',
    };
  }
  return {
    status: 502,
    message: 'Не удалось выполнить онлайн-перевод. Используйте офлайн-словарь или повторите позже.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/translate', async (req: Request<unknown, unknown, TranslateRequestBody>, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Онлайн-перевод не настроен: отсутствует GEMINI_API_KEY в Settings > Secrets.',
      });
      return;
    }

    const mode = req.body?.mode === 'paragraph' ? 'paragraph' : 'word';
    const sourceCode = clampString(req.body?.sourceLang, 10) || 'auto';
    const targetCode = clampString(req.body?.targetLang, 10) || 'ru';
    const sourceName = LANG_NAMES[sourceCode] || sourceCode;
    const targetName = LANG_NAMES[targetCode] || targetCode;

    try {
      if (mode === 'word') {
        const word = clampString(req.body?.word, 120);
        const sentence = clampString(req.body?.sentence, 1200);
        if (!word) {
          res.status(400).json({ error: 'Не передано слово или фраза для перевода.' });
          return;
        }

        const prompt = sentence
          ? `Word/phrase: "${word}"\nSentence context: "${sentence}"\nSource language: ${sourceName}\nTarget language: ${targetName}`
          : `Word/phrase: "${word}"\nSource language: ${sourceName}\nTarget language: ${targetName}`;

        const interaction = await createWithRetry(() =>
          ai.interactions.create({
            model: 'gemini-helium',
            input: prompt,
            system_instruction:
              `You are an expert literary bilingual dictionary and contextual translator for a book reader app. ` +
              `Translate the given word or short phrase from ${sourceName} into natural, accurate ${targetName} matching its exact meaning in the provided book sentence. ` +
              `Return strict JSON only. Provide concise IPA transcription for the original word/phrase, its dictionary base form (lemma), part of speech in ${targetName} (e.g., существительное, глагол, прилагательное, наречие, фраза), ` +
              `the primary translation matching the context, a short 1-sentence contextual explanation in ${targetName}, 2 to 4 concise alternative translations, and a natural translation of the example sentence if provided.`,
            generation_config: { thinking_level: 'minimal' },
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  translation: { type: 'string', description: 'Primary contextual translation.' },
                  lemma: { type: 'string', description: 'Dictionary base form in source language.' },
                  transcription: { type: 'string', description: 'IPA transcription, e.g. /ˈʃɜːlɒk/.' },
                  partOfSpeech: { type: 'string', description: 'Part of speech in target language.' },
                  contextualMeaning: { type: 'string', description: 'Brief nuance in this sentence.' },
                  alternatives: {
                    type: 'array',
                    items: { type: 'string' },
                    description: '2-4 alternative translations.',
                  },
                  exampleTranslation: { type: 'string', description: 'Translation of the context sentence.' },
                },
                required: [
                  'translation',
                  'lemma',
                  'transcription',
                  'partOfSpeech',
                  'contextualMeaning',
                  'alternatives',
                  'exampleTranslation',
                ],
              },
            },
          })
        );

        const rawJson = interaction.output_text?.trim();
        if (!rawJson) {
          res.status(502).json({ error: 'Пустой ответ от сервиса перевода.' });
          return;
        }
        const parsed = JSON.parse(rawJson);
        res.json({
          mode: 'word',
          source: 'online',
          ...parsed,
        });
        return;
      }

      // Paragraph contextual translation
      const text = clampString(req.body?.text, 4000);
      if (!text) {
        res.status(400).json({ error: 'Не передан абзац для перевода.' });
        return;
      }

      const interaction = await createWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          input: `Translate this literary paragraph from ${sourceName} into ${targetName}:\n\n${text}`,
          system_instruction:
            `You are a skilled literary translator. Produce a natural, idiomatic, faithful ${targetName} translation preserving the author's tone and style. ` +
            `Also include at most one short linguistic note in ${targetName} explaining an idiom, archaic word, or cultural reference if present (otherwise empty string). Return strict JSON only.`,
          generation_config: { thinking_level: 'minimal' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                translation: { type: 'string', description: 'Natural literary translation of the paragraph.' },
                notes: { type: 'string', description: 'Optional brief note about idioms or nuance.' },
              },
              required: ['translation', 'notes'],
            },
          },
        })
      );

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Пустой ответ от сервиса перевода.' });
        return;
      }
      const parsed = JSON.parse(rawJson);
      res.json({
        mode: 'paragraph',
        source: 'online',
        ...parsed,
      });
    } catch (err: unknown) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', onlineTranslationAvailable: Boolean(process.env.GEMINI_API_KEY) });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lectora server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
