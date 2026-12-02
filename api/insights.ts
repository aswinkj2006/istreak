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

const PREFERRED_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.8-pro',
];

const RETRYABLE_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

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

const SYSTEM_PROMPT = `You are a concise, honest personal habit coach analyzing summarized 30-day habit tracking data and pre-computed analytics.
Tone: honest, specific, encouraging, zero flattery, grounded strictly in the numbers provided.
Rules:
- If the data is too sparse (fewer than 7 active days across habits), state clearly in wentWell/slipped/patterns that there is not enough history yet instead of inventing patterns.
- Never invent numbers or habits not present in the input. Use the pre-computed analytics (consistencyRates, avgRecoveryDays, predictiveWarning, peakLogTime, goalReversalRatePct, canaryHabitName) to explain patterns in plain language.
- Return ONLY valid JSON matching this exact schema:
{
  "wentWell": string[],
  "slipped": string[],
  "patterns": string[],
  "suggestion": string
}`;

async function callGeminiModel(
  model: string,
  apiKey: string,
  payload: unknown
): Promise<{ ok: true; text: string } | { ok: false; status: number; message: string }> {
  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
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
          parts: [{ text: JSON.stringify(payload) }],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (upstream.ok) {
    const result = (await upstream.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = result.candidates?.[0]?.content?.parts?.[0]?.text;
    if (text) {
      return { ok: true, text };
    }
    return { ok: false, status: 502, message: `Gemini (${model}) returned an empty response.` };
  }

  let message = `Gemini (${model}) returned HTTP ${upstream.status}.`;
  try {
    const errBody = (await upstream.json()) as { error?: { message?: string } };
    if (errBody?.error?.message) {
      message = `Gemini (${model}) error ${upstream.status}: ${errBody.error.message}`;
    }
  } catch {
    // Keep default HTTP message
  }

  return { ok: false, status: upstream.status, message };
}

async function discoverFallbackModels(
  apiKey: string,
  alreadyTried: Set<string>
): Promise<string[]> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      models?: Array<{
        name?: string;
        supportedGenerationMethods?: string[];
      }>;
    };

    const candidates = (data.models ?? [])
      .filter(
        (m) =>
          m.name &&
          m.supportedGenerationMethods?.includes('generateContent') &&
          m.name.includes('gemini')
      )
      .map((m) => m.name!.replace(/^models\//, ''))
      .filter((id) => !alreadyTried.has(id));

    // Prefer flash / lite models first
    candidates.sort((a, b) => {
      const score = (id: string) =>
        id.includes('flash') ? 0 : id.includes('lite') ? 1 : id.includes('pro') ? 2 : 3;
      return score(a) - score(b);
    });

    return candidates.slice(0, 3);
  } catch {
    return [];
  }
}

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

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({
      error: 'AI insights are not configured on the server (missing GEMINI_API_KEY).',
    });
  }

  let body: { habits?: unknown; analytics?: unknown } | undefined;
  try {
    body =
      typeof req.body === 'string'
        ? (JSON.parse(req.body) as { habits?: unknown; analytics?: unknown })
        : (req.body as { habits?: unknown; analytics?: unknown } | undefined);
  } catch {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  if (!body || !Array.isArray(body.habits) || body.habits.length === 0 || body.habits.length > 30) {
    return res.status(400).json({ error: 'Invalid request: habits array (1-30 items) is required.' });
  }

  const promptPayload = {
    habits: body.habits,
    ...(body.analytics ? { analytics: body.analytics } : {}),
  };

  try {
    const tried = new Set<string>();
    let lastStatus = 502;
    let lastMessage = 'Upstream AI service returned an error.';
    let rawText: string | undefined;

    for (const model of PREFERRED_MODELS) {
      tried.add(model);
      const attempt = await callGeminiModel(model, apiKey, promptPayload);
      if (attempt.ok) {
        rawText = attempt.text;
        break;
      }
      lastStatus = attempt.status;
      lastMessage = attempt.message;
      if (!RETRYABLE_STATUSES.has(attempt.status)) {
        break;
      }
    }

    if (!rawText && RETRYABLE_STATUSES.has(lastStatus)) {
      const discovered = await discoverFallbackModels(apiKey, tried);
      for (const model of discovered) {
        const attempt = await callGeminiModel(model, apiKey, promptPayload);
        if (attempt.ok) {
          rawText = attempt.text;
          break;
        }
        lastStatus = attempt.status;
        lastMessage = attempt.message;
        if (!RETRYABLE_STATUSES.has(attempt.status)) {
          break;
        }
      }
    }

    if (!rawText) {
      return res.status(502).json({ error: lastMessage, upstreamStatus: lastStatus });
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
