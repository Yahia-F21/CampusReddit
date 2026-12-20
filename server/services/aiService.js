const { AppError } = require('../utils/AppError');

const DEFAULT_TIMEOUT_MS = 15000;
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';

function resolveProviderConfig() {
  const requested = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const openaiKey = (process.env.OPENAI_API_KEY || '').trim();

  const geminiModel = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  const openaiModel = (process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL).trim();

  if (requested === 'gemini') {
    if (!geminiKey) {
      return null;
    }
    return { provider: 'gemini', apiKey: geminiKey, model: geminiModel };
  }

  if (requested === 'openai') {
    if (!openaiKey) {
      return null;
    }
    return { provider: 'openai', apiKey: openaiKey, model: openaiModel };
  }

  if (geminiKey) {
    return { provider: 'gemini', apiKey: geminiKey, model: geminiModel };
  }

  if (openaiKey) {
    return { provider: 'openai', apiKey: openaiKey, model: openaiModel };
  }

  return null;
}

function buildPrompt({ title, content, communityName }) {
  const safeCommunity = communityName || 'CampusReddit';
  const safeContent = (content || '').trim();
  const bodySection = safeContent
    ? `Content:\n${safeContent.slice(0, 8000)}`
    : 'Content: (Title-only post with no body text.)';

  return [
    `You are helping university students read CampusReddit discussions quickly.`,
    `Summarize the following post from r/${safeCommunity} in 2 to 4 clear, concise sentences or short bullet points.`,
    `Focus on the key takeaways, question asked, or advice given. Do not invent facts not present in the post.`,
    '',
    `Title: ${title}`,
    bodySection,
  ].join('\n');
}

async function callGemini({ apiKey, model, prompt, fetchImpl, signal }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 300,
      },
    }),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Gemini responded with status ${response.status}`);
  }

  const data = await response.json();
  const text = (data?.candidates?.[0]?.content?.parts || [])
    .map((part) => part?.text || '')
    .join('')
    .trim();

  if (!text) {
    throw new Error('Gemini returned an empty summary');
  }

  return text;
}

async function callOpenAI({ apiKey, model, prompt, fetchImpl, signal }) {
  const response = await fetchImpl('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content: 'You concisely summarize university student discussion posts.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.3,
      max_tokens: 300,
    }),
    signal,
  });

  if (!response.ok) {
    throw new Error(`OpenAI responded with status ${response.status}`);
  }

  const data = await response.json();
  const text = (data?.choices?.[0]?.message?.content || '').trim();

  if (!text) {
    throw new Error('OpenAI returned an empty summary');
  }

  return text;
}

/**
 * Summarize a CampusReddit post using the configured server-side generative AI provider.
 * API keys are strictly read from environment variables and never exposed in errors.
 */
async function summarizePostContent(
  { title, content = '', communityName = 'CampusReddit' },
  { fetchImpl = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const config = resolveProviderConfig();
  if (!config) {
    throw new AppError(
      'AI summarization is not configured on the server. Set GEMINI_API_KEY or OPENAI_API_KEY in server/.env.',
      503
    );
  }

  if (typeof fetchImpl !== 'function') {
    throw new AppError(
      'AI summarization service is currently unavailable. Please try again later.',
      502
    );
  }

  const prompt = buildPrompt({ title, content, communityName });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const summary =
      config.provider === 'gemini'
        ? await callGemini({
            apiKey: config.apiKey,
            model: config.model,
            prompt,
            fetchImpl,
            signal: controller.signal,
          })
        : await callOpenAI({
            apiKey: config.apiKey,
            model: config.model,
            prompt,
            fetchImpl,
            signal: controller.signal,
          });

    return {
      summary,
      provider: config.provider,
      model: config.model,
    };
  } catch {
    throw new AppError(
      'AI summarization service is currently unavailable. Please try again later.',
      502
    );
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  summarizePostContent,
};
