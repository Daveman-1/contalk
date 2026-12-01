// Server-side Google Gemini API client (uses process.env.GEMINI_API_KEY — never hardcoded)

const DEFAULT_MODELS = ['gemini-2.5-flash', 'gemini-3.5-flash-lite'];

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

function getModelList() {
  const preferred = String(process.env.GEMINI_MODEL || '').trim();
  const list = preferred ? [preferred, ...DEFAULT_MODELS] : [...DEFAULT_MODELS];
  return Array.from(new Set(list));
}

function extractText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .filter((p) => !p?.thought && typeof p?.text === 'string')
    .map((p) => p.text)
    .join('\n')
    .trim();
}

function parseJsonSafe(rawText) {
  if (!rawText) return null;
  let cleaned = String(rawText).trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Calls Google Gemini generateContent with automatic model fallback,
 * zero thinking-token overhead on 2.5 models, and strict JSON validation.
 */
export async function callGemini({
  systemPrompt,
  userPrompt,
  expectJson = true,
  responseSchema = null,
  temperature = 0.88,
  maxOutputTokens = 2500,
}) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment variables.');
  }

  const models = getModelList();
  let lastError = 'Gemini request failed';

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const isGemini25 = model.startsWith('gemini-2.5');
    const generationConfig = {
      temperature,
      maxOutputTokens,
      ...(isGemini25 ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      ...(expectJson ? { responseMimeType: 'application/json' } : {}),
      ...(expectJson && responseSchema ? { responseSchema } : {}),
    };

    const payload = {
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig,
      ...(systemPrompt
        ? { systemInstruction: { parts: [{ text: systemPrompt }] } }
        : {}),
    };

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
        cache: 'no-store',
      });

      const bodyText = await res.text();
      if (!res.ok) {
        let msg = `HTTP ${res.status}`;
        try {
          const parsedErr = JSON.parse(bodyText);
          msg = parsedErr?.error?.message || msg;
        } catch {}
        lastError = `${model}: ${msg}`;
        if (res.status === 400 || res.status === 404 || res.status === 429 || res.status === 503) {
          continue;
        }
        throw new Error(lastError);
      }

      const data = JSON.parse(bodyText);
      const finishReason = data?.candidates?.[0]?.finishReason;
      const text = extractText(data);
      if (!text) {
        lastError = `${model}: Empty response from Gemini`;
        continue;
      }

      if (expectJson) {
        const json = parseJsonSafe(text);
        if (!json || typeof json !== 'object' || Array.isArray(json)) {
          lastError = `${model}: Incomplete JSON response (finishReason=${finishReason || 'unknown'})`;
          continue;
        }
        return { model, json, text };
      }

      return { model, json: null, text };
    } catch (err) {
      lastError = err?.message || String(err);
    }
  }

  throw new Error(lastError);
}

const STORY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    originalStory: { type: 'STRING' },
    perspectiveOf: { type: 'STRING' },
    part1: { type: 'STRING' },
    fullStory: { type: 'STRING' },
  },
  required: ['title', 'originalStory', 'perspectiveOf', 'part1', 'fullStory'],
};

const DILEMMA_SCHEMA = {
  type: 'OBJECT',
  properties: {
    category: { type: 'STRING', enum: ['Movie Choice', 'Anime Choice'] },
    title: { type: 'STRING' },
    context: { type: 'STRING' },
    scenario: { type: 'STRING' },
    redPill: {
      type: 'OBJECT',
      properties: {
        label: { type: 'STRING' },
        consequence: { type: 'STRING' },
      },
      required: ['label', 'consequence'],
    },
    bluePill: {
      type: 'OBJECT',
      properties: {
        label: { type: 'STRING' },
        consequence: { type: 'STRING' },
      },
      required: ['label', 'consequence'],
    },
    question: { type: 'STRING' },
  },
  required: ['category', 'title', 'context', 'scenario', 'redPill', 'bluePill', 'question'],
};

const CUSTOM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    body: { type: 'STRING' },
    feedTeaser: { type: 'STRING' },
  },
  required: ['title', 'body', 'feedTeaser'],
};

/**
 * Generates structured content for an AI channel based on its mode and admin-regulated prompt.
 */
export async function generateChannelContent(channel, { topicHint = '' } = {}) {
  const recent = Array.isArray(channel.recentTitles) ? channel.recentTitles.slice(0, 12) : [];
  const avoidLine =
    recent.length > 0
      ? `Do NOT repeat any of these recently covered stories/topics: ${recent.join('; ')}.`
      : 'Pick an iconic, instantly recognizable topic that sparks lively discussion.';
  const hintLine = topicHint ? `Specific topic/angle requested by admin: "${topicHint}".` : '';

  if (channel.mode === 'perspective_story') {
    const userPrompt = [
      'Create one fresh Perspective Story.',
      avoidLine,
      hintLine,
      'Guidelines for each JSON field:',
      '- title: Catchy short title (4-8 words)',
      '- originalStory: Name of the famous story, fairy tale, myth, or historical event',
      '- perspectiveOf: The unexpected secondary or misunderstood character telling the story',
      '- part1: A gripping Part 1 hook (180-280 characters) that ends on suspense so readers want to read the rest in the channel',
      '- fullStory: The complete first-person retelling (3-4 vivid short paragraphs, ~800-1300 characters total, ending with one open discussion question)',
    ]
      .filter(Boolean)
      .join('\n');

    const res = await callGemini({
      systemPrompt: channel.systemPrompt,
      userPrompt,
      expectJson: true,
      responseSchema: STORY_SCHEMA,
      temperature: 0.9,
      maxOutputTokens: 2500,
    });

    const j = res.json;
    if (!j?.title || !j?.fullStory) {
      throw new Error('Gemini returned an incomplete Perspective Story.');
    }

    const title = String(j.title).trim().slice(0, 90);
    const originalStory = String(j.originalStory || 'Classic Tale').trim().slice(0, 80);
    const perspectiveOf = String(j.perspectiveOf || 'An Unexpected Witness').trim().slice(0, 80);
    const fullStory = String(j.fullStory).trim().slice(0, 2600);
    const part1 = String(j.part1 || fullStory.slice(0, 260)).trim().slice(0, 300);

    return {
      model: res.model,
      title,
      messageContent: `[ai_story]${JSON.stringify({
        title,
        originalStory,
        perspectiveOf,
        part1,
        fullStory,
      })}`,
      feedContent: `📖 Part 1 — "${title}" (${originalStory}, told by ${perspectiveOf})\n\n${part1}\n\nRead the full story in #${channel.slug} #perspectivestories`.slice(
        0,
        500
      ),
    };
  }

  if (channel.mode === 'red_blue_pill') {
    const userPrompt = [
      'Create one fresh Red Pill or Blue Pill dilemma inspired by a tough choice from a famous MOVIE or ANIME.',
      'Alternate naturally between iconic movies (e.g. The Matrix, The Dark Knight, Interstellar, Inception, Avengers: Infinity War, Dune, Spider-Man, Arrival, Ex Machina, The Prestige) and iconic anime (e.g. Attack on Titan, Death Note, Naruto, Fullmetal Alchemist, Code Geass, Tokyo Ghoul, Demon Slayer, Jujutsu Kaisen, Steins;Gate, Vinland Saga).',
      avoidLine,
      hintLine,
      'Guidelines for each JSON field:',
      '- category: Either "Movie Choice" or "Anime Choice"',
      '- title: Punchy short title (3-7 words)',
      '- context: Movie or Anime title and the character whose shoes you are in (e.g. "Attack on Titan · Commander Erwin" or "The Dark Knight · Ferry Passengers")',
      '- scenario: A complete, tense 2-3 sentence scenario putting the reader right at that exact moment of decision (180-320 characters)',
      '- redPill.label: Short bold Red Pill choice (5-14 words)',
      '- redPill.consequence: 2-3 sharp sentences describing the likely moral & story consequences of choosing the Red Pill',
      '- bluePill.label: Short bold Blue Pill choice (5-14 words)',
      '- bluePill.consequence: 2-3 sharp sentences describing the likely moral & story consequences of choosing the Blue Pill',
      '- question: One short provocative closing question (under 110 characters)',
    ]
      .filter(Boolean)
      .join('\n');

    const res = await callGemini({
      systemPrompt: channel.systemPrompt,
      userPrompt,
      expectJson: true,
      responseSchema: DILEMMA_SCHEMA,
      temperature: 0.9,
      maxOutputTokens: 2500,
    });

    const j = res.json;
    if (!j?.title || !j?.scenario || !j?.redPill?.label || !j?.bluePill?.label) {
      throw new Error('Gemini returned an incomplete Red Pill / Blue Pill dilemma.');
    }

    const category = j.category === 'Anime Choice' ? 'Anime Choice' : 'Movie Choice';
    const title = String(j.title).trim().slice(0, 90);
    const context = String(j.context || category).trim().slice(0, 90);
    const scenario = String(j.scenario).trim().slice(0, 500);
    const redPill = {
      label: String(j.redPill.label).trim().slice(0, 140),
      consequence: String(j.redPill.consequence || '').trim().slice(0, 650),
    };
    const bluePill = {
      label: String(j.bluePill.label).trim().slice(0, 140),
      consequence: String(j.bluePill.consequence || '').trim().slice(0, 650),
    };
    const question = String(j.question || 'Which pill do you take — and why?').trim().slice(0, 140);

    return {
      model: res.model,
      title,
      messageContent: `[ai_dilemma]${JSON.stringify({
        category,
        title,
        context,
        scenario,
        redPill,
        bluePill,
        question,
      })}`,
      feedContent: `🔴🔵 ${category}: "${title}" (${context})\n${scenario.slice(0, 210)}\n\n🔴 ${redPill.label}\n🔵 ${bluePill.label}\n\nPick a pill & reveal consequences in #${channel.slug} #redpillbluepill`.slice(
        0,
        500
      ),
    };
  }

  // Custom Admin-Created AI Channel
  const userPrompt = [
    'Generate one engaging post for this community channel following your system instructions.',
    avoidLine,
    hintLine,
    'Guidelines for each JSON field:',
    '- title: Short engaging title (3-8 words)',
    '- body: The full post for the channel (400-1100 characters, ending with an engaging question for the room)',
    '- feedTeaser: A concise teaser (180-280 characters) suitable for the Live Feed',
  ]
    .filter(Boolean)
    .join('\n');

  const res = await callGemini({
    systemPrompt: channel.systemPrompt,
    userPrompt,
    expectJson: true,
    responseSchema: CUSTOM_SCHEMA,
    temperature: 0.88,
    maxOutputTokens: 2500,
  });

  const j = res.json;
  if (!j?.title || !j?.body) {
    throw new Error('Gemini returned an incomplete channel post.');
  }

  const title = String(j.title).trim().slice(0, 90);
  const body = String(j.body).trim().slice(0, 2400);
  const feedTeaser = String(j.feedTeaser || body.slice(0, 260)).trim().slice(0, 300);

  return {
    model: res.model,
    title,
    messageContent: `[ai_post]${JSON.stringify({
      channelName: channel.name,
      title,
      body,
    })}`,
    feedContent: `✨ ${title}\n\n${feedTeaser}\n\nJoin the conversation in #${channel.slug} #${String(
      channel.slug || 'contalk'
    ).replace(/[^a-z0-9]/gi, '')}`.slice(0, 500),
  };
}
