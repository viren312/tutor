import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client using Interactions API
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Simple in-memory rate limiter for AI generation endpoint (per IP)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string, maxRequests = 20, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // Server-side AI Parent Progress Report Generator
  app.post('/api/ai/progress-report', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many report requests. Please wait a minute and try again.' });
      return;
    }

    const studentName = sanitizeText(req.body?.studentName, 100);
    const parentName = sanitizeText(req.body?.parentName, 100) || 'Parent';
    const subject = sanitizeText(req.body?.subject, 80);
    const grade = sanitizeText(req.body?.grade, 40);
    const period = req.body?.period === 'Monthly' ? 'Monthly' : 'Weekly';
    const channel = req.body?.channel === 'Email' ? 'Email' : 'WhatsApp';
    const rawNotes = sanitizeText(req.body?.rawNotes, 2000);
    const attendanceSummary = sanitizeText(req.body?.attendanceSummary, 240);
    const testScoresSummary = sanitizeText(req.body?.testScoresSummary, 400);
    const tutorName = sanitizeText(req.body?.tutorName, 100) || 'Your Tutor';
    const instituteName = sanitizeText(req.body?.instituteName, 120) || 'guruLog AI';
    const tone = sanitizeText(req.body?.tone, 40) || 'Warm & Encouraging';

    if (!studentName || !subject || !rawNotes) {
      res.status(400).json({
        error: 'Student name, subject, and brief teacher notes are required to generate a progress report.',
      });
      return;
    }

    try {
      const ai = getGeminiClient();

      const formatGuidance =
        channel === 'WhatsApp'
          ? 'Format cleanly for WhatsApp: concise warm paragraphs, tasteful emojis (3-5 across greetings and bullets like 🙏 📚 ✨ 🎯), subtle *bold* headings (single asterisks only), hyphen bullet points, ready to paste straight into WhatsApp without markdown code fences or hash headers.'
          : 'Format cleanly as a polite parent email: include a clear "Subject:" first line, warm greeting, structured progress highlights, next steps, and professional sign-off. No markdown code fences or hash headers.';

      const systemInstruction = `You are a thoughtful, experienced educator writing a ${period.toLowerCase()} student progress update for parents from ${tutorName} at ${instituteName}.
Your tone is ${tone}: encouraging, specific, honest about growth areas without being harsh, and grounded strictly in the attendance, test scores, and teacher notes provided.
Never invent test scores, grades, or topics not mentioned in the input.
Keep the update concise (130-210 words) and immediately actionable for parents.
${formatGuidance}`;

      const prompt = [
        `Student: ${studentName} (${grade || 'Student'})`,
        `Subject: ${subject}`,
        `Parent: ${parentName}`,
        `Reporting Period: ${period}`,
        attendanceSummary ? `Attendance Record: ${attendanceSummary}` : '',
        testScoresSummary ? `Recent Test Scores & Homework: ${testScoresSummary}` : '',
        `Teacher Notes:\n${rawNotes}`,
        `Sign off as: ${tutorName}, ${instituteName}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const message = interaction.output_text?.trim();
      if (!message) {
        res.status(502).json({
          error: 'The AI service returned an empty response. Please try again with more detailed notes.',
        });
        return;
      }

      res.json({
        message,
        model: 'gemini-helium',
        period,
        channel,
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Unexpected server error';
      console.error('AI progress report error:', errMsg);
      if (errMsg.includes('GEMINI_API_KEY is not configured')) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to generate AI reports.',
        });
        return;
      }
      if (errMsg.includes('PERMISSION_DENIED') || errMsg.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'Gemini API key could not be verified. Please check your key in Settings > Secrets.',
        });
        return;
      }
      if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
        res.status(429).json({
          error: 'Gemini API quota limit reached. Please try again shortly or verify billing in Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({
        error: 'Unable to generate progress report right now. Please try again in a moment.',
      });
    }
  });

  // Mount Vite dev server in development, static dist in production
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`guruLog AI server running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start guruLog AI server:', err);
  process.exit(1);
});
