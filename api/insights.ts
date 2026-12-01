// Vercel Serverless Function: POST /api/insights
// Reads GEMINI_API_KEY from environment variables. Never logs user data.

interface ReqLike {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 10;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (ipHits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    ipHits.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  ipHits.set(ip, timestamps);
  return false;
}

const SYSTEM_PROMPT = `You are a concise, honest personal habit coach analyzing summarized 30-day habit tracking data.
Tone: honest, specific, encouraging, zero flattery, grounded strictly in the numbers provided.
Rules:
- If the data is too sparse (fewer than 7 active days across habits), state clearly in wentWell/slipped/patterns that there is not enough history yet instead of inventing patterns.
- Never invent numbers or habits not present in the input.
- Return ONLY valid JSON matching this exact schema:
{
  "wentWell": string[],
  "slipped": string[],
  "patterns": string[],
  "suggestion": string
}`;

export default async function handler(req: ReqLike, res: ResLike) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const forwarded = req.headers?.['x-forwarded-for'];
  const clientIp = Array.isArray(forwarded)
    ? forwarded[0]
    : (forwarded ?? 'unknown').split(',')[0].trim();

  if (isRateLimited(clientIp)) {
    return res.status(429).json({ error: 'Too many requests. Please try again in a minute.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'AI insights are not configured on the server (missing GEMINI_API_KEY).',
    });
  }

  const body = req.body as { habits?: unknown } | undefined;
  if (!body || !Array.isArray(body.habits) || body.habits.length === 0 || body.habits.length > 30) {
    return res.status(400).json({ error: 'Invalid request: habits array (1-30 items) is required.' });
  }

  try {
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const upstream = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: JSON.stringify({ habits: body.habits }) }],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!upstream.ok) {
      return res.status(502).json({ error: 'Upstream AI service returned an error.' });
    }

    const result = (await upstream.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };

    const rawText = result.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return res.status(502).json({ error: 'Empty response from AI service.' });
    }

    const parsed = JSON.parse(rawText) as {
      wentWell?: unknown;
      slipped?: unknown;
      patterns?: unknown;
      suggestion?: unknown;
    };

    return res.status(200).json({
      wentWell: Array.isArray(parsed.wentWell) ? parsed.wentWell.map(String) : [],
      slipped: Array.isArray(parsed.slipped) ? parsed.slipped.map(String) : [],
      patterns: Array.isArray(parsed.patterns) ? parsed.patterns.map(String) : [],
      suggestion: typeof parsed.suggestion === 'string' ? parsed.suggestion : '',
    });
  } catch {
    return res.status(500).json({ error: 'Failed to generate insights.' });
  }
}
