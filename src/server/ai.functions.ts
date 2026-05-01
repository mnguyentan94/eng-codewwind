import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ─── Provider configs ───────────────────────────────────────────────────────

type ProviderConfig = {
  url: string;
  model: string;
  name: string;
};

const PROVIDER_CONFIGS: Record<string, ProviderConfig> = {
  google: {
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    model: "gemini-2.0-flash",
    name: "Google AI Studio",
  },
  groq: {
    url: "https://api.groq.com/openai/v1/chat/completions",
    model: "llama-3.3-70b-versatile",
    name: "Groq",
  },
  openrouter: {
    url: "https://openrouter.ai/api/v1/chat/completions",
    model: "meta-llama/llama-3.3-70b-instruct:free",
    name: "OpenRouter",
  },
  mistral: {
    url: "https://api.mistral.ai/v1/chat/completions",
    model: "mistral-small-latest",
    name: "Mistral AI",
  },
};

// Lovable AI Gateway fallback
const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const GATEWAY_MODEL = "google/gemini-2.5-pro";

// ─── Types ──────────────────────────────────────────────────────────────────

type ProviderKey = { provider: string; key: string };

type AIBody = {
  messages: Array<{ role: string; content: string }>;
  response_format?: { type: "json_object" };
};

type AIResult = { ok: true; content: string } | { ok: false; error: string };

// ─── Single provider call ───────────────────────────────────────────────────

async function callProvider(
  config: ProviderConfig,
  key: string,
  body: AIBody,
): Promise<AIResult> {
  try {
    const res = await fetch(config.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        // OpenRouter requires these headers
        ...(config.url.includes("openrouter")
          ? {
              "HTTP-Referer": "https://engpath.app",
              "X-Title": "EngPath AI Mentor",
            }
          : {}),
      },
      body: JSON.stringify({ model: config.model, ...body }),
    });

    if (res.status === 429) {
      return { ok: false, error: `RATE_LIMIT:${config.name} hết quota tạm thời` };
    }
    if (res.status === 402) {
      return { ok: false, error: `NO_CREDIT:${config.name} hết credit` };
    }
    if (res.status === 401 || res.status === 403) {
      const errText = await res.text().catch(() => "");
      console.error(`[${config.name}] 401/403 error:`, errText);
      return { ok: false, error: `INVALID_KEY:${config.name} — API key không hợp lệ (${res.status}: ${errText.slice(0, 100)})` };
    }
    if (!res.ok) {
      const t = await res.text();
      console.error(`[${config.name}] error:`, res.status, t);
      return { ok: false, error: `ERROR:${config.name} lỗi (${res.status})` };
    }

    const json = await res.json();
    const content: string | undefined = json.choices?.[0]?.message?.content;
    if (!content) return { ok: false, error: `EMPTY:${config.name} trả về rỗng` };
    return { ok: true, content };
  } catch (e) {
    console.error(`[${config.name}] call failed:`, e);
    return {
      ok: false,
      error: `ERROR:${e instanceof Error ? e.message : "Lỗi kết nối"}`,
    };
  }
}

// ─── Main callAI with multi-provider fallback ───────────────────────────────

/**
 * Try each provider key in order. Skip on rate limit / invalid key.
 * Falls back to Lovable Gateway if all user keys fail.
 */
async function callAI(
  body: AIBody,
  providerKeys?: ProviderKey[],
): Promise<AIResult> {
  const keys = providerKeys ?? [];

  // Debug log
  console.log("[callAI] Received keys:", keys.map(k => ({ provider: k.provider, keyLen: k.key?.length, keyStart: k.key?.slice(0, 4) })));

  // Try each user-provided key in order
  const skippableErrors = ["RATE_LIMIT:", "NO_CREDIT:", "EMPTY:", "ERROR:"];

  for (const { provider, key } of keys) {
    const trimmedKey = key?.trim();
    if (!trimmedKey || trimmedKey.length < 10) {
      console.warn(`[callAI] Skipping ${provider}: key too short or empty (len=${trimmedKey?.length})`);
      continue;
    }
    const config = PROVIDER_CONFIGS[provider];
    if (!config) {
      console.warn(`[callAI] Skipping ${provider}: no config found`);
      continue;
    }

    console.log(`[callAI] Trying ${provider}...`);
    const result = await callProvider(config, trimmedKey, body);
    if (result.ok) {
      console.log(`[callAI] Success with ${provider}`);
      return result;
    }

    const isSkippable = skippableErrors.some((prefix) =>
      result.error.startsWith(prefix),
    );
    console.warn(`[callAI] Skipping ${provider}:`, result.error, `(skippable=${isSkippable})`);
    // Continue to next provider
  }

  // Fallback: Lovable Gateway
  const gatewayKey = process.env.LOVABLE_API_KEY;
  if (!gatewayKey) {
    if (keys.length === 0) {
      return {
        ok: false,
        error:
          "Chưa có API key nào. Vào Settings → thêm ít nhất 1 key miễn phí (Google / Groq / OpenRouter / Mistral).",
      };
    }
    return {
      ok: false,
      error:
        "Tất cả API key đều tạm thời hết quota. Thêm key từ provider khác hoặc thử lại sau.",
    };
  }

  try {
    const res = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${gatewayKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: GATEWAY_MODEL, ...body }),
    });
    if (res.status === 429)
      return { ok: false, error: "Quá nhiều yêu cầu — thử lại sau." };
    if (res.status === 402)
      return {
        ok: false,
        error:
          "Hết credit AI — thêm Google/Groq/OpenRouter/Mistral key trong Settings để dùng free.",
      };
    if (!res.ok) return { ok: false, error: `AI lỗi (${res.status})` };
    const json = await res.json();
    const content: string | undefined = json.choices?.[0]?.message?.content;
    if (!content) return { ok: false, error: "AI trả về rỗng" };
    return { ok: true, content };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Lỗi không xác định",
    };
  }
}

// ─── Shared input schema ─────────────────────────────────────────────────────

const providerKeySchema = z.object({
  provider: z.enum(["google", "groq", "openrouter", "mistral"]),
  key: z.string().max(300),
});

const providerKeysSchema = z.array(providerKeySchema).max(10).optional();

// ─── lookupWord ──────────────────────────────────────────────────────────────

const wordSchema = z.object({
  word: z.string().min(1).max(80),
  // legacy single key (backward compat)
  userApiKey: z.string().max(300).optional(),
  // new multi-key
  userApiKeys: providerKeysSchema,
});

export type LookupResult = {
  word: string;
  ipa: string;
  word_type: string;
  meaning_vn: string;
  example_en: string;
  context_vn: string;
  related_words: string[];
  mnemonic_vi: string;
  image_prompt: string;
  source: "Cambridge" | "Oxford";
};

export const lookupWord = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const parsed = wordSchema.parse(input);
    console.log("[lookupWord] Parsed input keys:", parsed.userApiKeys?.map(k => ({ provider: k.provider, keyLen: k.key?.length, keyStart: k.key?.slice(0, 8) })));
    return parsed;
  })
  .handler(async ({ data }): Promise<{ ok: true; data: LookupResult } | { ok: false; error: string }> => {
    const providerKeys = resolveKeys(data.userApiKeys, data.userApiKey);
    console.log("[lookupWord] Resolved keys:", providerKeys.map(k => ({ provider: k.provider, keyLen: k.key?.length, keyStart: k.key?.slice(0, 8) })));
    const prompt = `You are an authoritative English dictionary for Vietnamese learners.
Your knowledge MUST be based ONLY on Cambridge Dictionary or Oxford Learner's Dictionary entries — no slang, no made-up definitions. Pick whichever of the two has the clearer, more standard entry for this word.

User input: "${data.word}"

INSTRUCTION: If the input is Vietnamese (e.g., "đẹp trai", "thông minh", "cuốn hút"), find the most appropriate English word that matches that meaning. If the input is already English, use it directly.

Respond ONLY in this exact JSON format, no markdown, no extra text:
{
  "word": "",
  "ipa": "",
  "word_type": "",
  "meaning_vn": "",
  "example_en": "",
  "context_vn": "",
  "related_words": ["", ""],
  "mnemonic_vi": "",
  "image_prompt": "",
  "source": "Cambridge" | "Oxford"
}
Rules:
- word: the English word (from dictionary, NOT the Vietnamese input)
- ipa: standard IPA from the chosen dictionary, wrapped in / /
- meaning_vn: Vietnamese, 1–2 most common meanings, concise
- example_en: natural workplace/academic sentence, bold the target word with **word**
- context_vn: 1 sentence Vietnamese — when/how to use this word in real life
- related_words: 2–3 collocations or word family (e.g. negotiate → negotiation, negotiator)
- mnemonic_vi: a Vietnamese keyword mnemonic — find a Vietnamese word/phrase that SOUNDS LIKE the English word, then create a vivid funny image linking that sound to the meaning. Example: "negotiate" → "nhai gót" → "Hình dung hai sếp đang nhai gót giày nhau để đàm phán hợp đồng 😄"
- image_prompt: a short English prompt (max 15 words) to generate a mnemonic illustration, whimsical style
- word_type: one of noun, verb, adjective, adverb, phrase
- source: exactly "Cambridge" or "Oxford" — whichever dictionary you based the entry on`;

    const ai = await callAI(
      { messages: [{ role: "user", content: prompt }], response_format: { type: "json_object" } },
      providerKeys,
    );
    if (!ai.ok) return ai;
    try {
      const parsed = JSON.parse(ai.content);
      const rawSource = String(parsed.source || "").toLowerCase();
      const source: "Cambridge" | "Oxford" = rawSource.includes("oxford") ? "Oxford" : "Cambridge";
      const result: LookupResult = {
        word: String(parsed.word || data.word),
        ipa: String(parsed.ipa || ""),
        word_type: String(parsed.word_type || ""),
        meaning_vn: String(parsed.meaning_vn || ""),
        example_en: String(parsed.example_en || ""),
        context_vn: String(parsed.context_vn || ""),
        related_words: Array.isArray(parsed.related_words)
          ? parsed.related_words.map((s: unknown) => String(s)).slice(0, 5)
          : [],
        mnemonic_vi: String(parsed.mnemonic_vi || ""),
        image_prompt: String(parsed.image_prompt || ""),
        source,
      };
      return { ok: true, data: result };
    } catch (e) {
      console.error("Lookup parse failed:", e);
      return { ok: false, error: "AI trả về dữ liệu không hợp lệ" };
    }
  });

// ─── generateWordsByTopic ────────────────────────────────────────────────────

const topicInput = z.object({
  topic: z.string().min(1).max(100),
  count: z.number().int().min(3).max(30),
  level: z.enum(["beginner", "intermediate", "advanced"]).optional(),
  userApiKey: z.string().max(300).optional(),
  userApiKeys: providerKeysSchema,
});

export const generateWordsByTopic = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => topicInput.parse(input))
  .handler(async ({ data }): Promise<{ ok: true; words: string[] } | { ok: false; error: string }> => {
    const providerKeys = resolveKeys(data.userApiKeys, data.userApiKey);
    const level = data.level ?? "intermediate";
    const prompt = `You are an English vocabulary curator. Generate exactly ${data.count} useful English words/phrases related to the topic: "${data.topic}".
Constraints:
- Level: ${level} (B1-C1 range for intermediate)
- All entries MUST exist in Cambridge Dictionary or Oxford Learner's Dictionary
- Mix of nouns, verbs, adjectives, and useful collocations relevant to the topic
- No duplicates, no overly basic words (skip: "good", "bad", "go", etc. unless they form a key collocation)
- Lowercase, base form

Respond ONLY with this JSON, no markdown:
{ "words": ["word1", "word2", ...] }`;

    const ai = await callAI(
      { messages: [{ role: "user", content: prompt }], response_format: { type: "json_object" } },
      providerKeys,
    );
    if (!ai.ok) return ai;
    try {
      const parsed = JSON.parse(ai.content);
      const words: string[] = Array.isArray(parsed.words)
        ? parsed.words
            .map((s: unknown) => String(s).toLowerCase().trim())
            .filter((s: string) => s.length > 0 && s.length < 80)
            .slice(0, data.count)
        : [];
      if (words.length === 0) return { ok: false, error: "AI không trả về từ nào" };
      return { ok: true, words };
    } catch (e) {
      console.error("Topic parse failed:", e);
      return { ok: false, error: "AI trả về dữ liệu không hợp lệ" };
    }
  });

// ─── generateGapfill ─────────────────────────────────────────────────────────

const gapfillInput = z.object({
  words: z.array(z.string().min(1).max(60)).min(3).max(10),
  userApiKey: z.string().max(300).optional(),
  userApiKeys: providerKeysSchema,
});

export type GapfillResult = {
  paragraph: string;
  answers: string[];
  hints_vn: string[];
};

export const generateGapfill = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const parsed = gapfillInput.parse(input);
    console.log("[generateGapfill] Parsed input keys:", parsed.userApiKeys?.map(k => ({ provider: k.provider, keyLen: k.key?.length, keyStart: k.key?.slice(0, 8) })));
    return parsed;
  })
  .handler(async ({ data }): Promise<{ ok: true; data: GapfillResult } | { ok: false; error: string }> => {
    const providerKeys = resolveKeys(data.userApiKeys, data.userApiKey);
    console.log("[generateGapfill] Resolved keys:", providerKeys.map(k => ({ provider: k.provider, keyLen: k.key?.length, keyStart: k.key?.slice(0, 8) })));
    const list = data.words.map((w, i) => `${i + 1}. ${w}`).join("\n");
    const prompt = `You are an English teacher creating a fill-in-the-blank exercise for Vietnamese learners.
Use EXACTLY these ${data.words.length} target words (in any order):
${list}

Write ONE coherent paragraph (3-5 sentences) using all target words naturally. Replace each target word with a numbered placeholder like {1}, {2}, etc. The numbers MUST correspond to the order you used the words in the paragraph (NOT the order above).

Respond ONLY with this JSON, no markdown:
{
  "paragraph": "Sentence with {1} blanks {2}...",
  "answers": ["word_for_1", "word_for_2", ...],
  "hints_vn": ["gợi ý ngắn cho từ 1", "gợi ý cho từ 2", ...]
}
- answers must use the EXACT base form provided (lowercase). If you used a different inflection, still put the base form here.
- hints_vn: very short Vietnamese clue (4-8 words) describing the meaning, do NOT include the English word.`;

    const ai = await callAI(
      { messages: [{ role: "user", content: prompt }], response_format: { type: "json_object" } },
      providerKeys,
    );
    if (!ai.ok) return ai;
    try {
      const parsed = JSON.parse(ai.content);
      const result: GapfillResult = {
        paragraph: String(parsed.paragraph || ""),
        answers: Array.isArray(parsed.answers)
          ? parsed.answers.map((s: unknown) => String(s).toLowerCase().trim())
          : [],
        hints_vn: Array.isArray(parsed.hints_vn)
          ? parsed.hints_vn.map((s: unknown) => String(s))
          : [],
      };
      if (!result.paragraph || result.answers.length === 0) {
        return { ok: false, error: "AI trả về dữ liệu không hợp lệ" };
      }
      return { ok: true, data: result };
    } catch (e) {
      console.error("Gapfill parse failed:", e);
      return { ok: false, error: "AI trả về dữ liệu không hợp lệ" };
    }
  });

// ─── roleplayChat ────────────────────────────────────────────────────────────

const roleplayInput = z.object({
  scenario: z.string().min(1).max(200),
  target_words: z.array(z.string().min(1).max(60)).max(20),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(2000),
      }),
    )
    .max(40),
  userApiKey: z.string().max(300).optional(),
  userApiKeys: providerKeysSchema,
});

export const roleplayChat = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => roleplayInput.parse(input))
  .handler(async ({ data }): Promise<{ ok: true; reply: string } | { ok: false; error: string }> => {
    const providerKeys = resolveKeys(data.userApiKeys, data.userApiKey);
    const system = `You are an English conversation partner role-playing this scenario: "${data.scenario}".
Rules:
- Reply in natural English, 1-3 sentences max.
- Stay in character. Drive the conversation forward with a question or follow-up.
- Subtly encourage the learner to use these target words: ${data.target_words.join(", ") || "(any vocabulary)"}.
- Do NOT correct grammar mid-conversation. Just chat naturally.
- Keep tone friendly and encouraging.`;

    const ai = await callAI(
      { messages: [{ role: "system", content: system }, ...data.history] },
      providerKeys,
    );
    if (!ai.ok) return ai;
    return { ok: true, reply: ai.content.trim() };
  });

// ─── roleplayFeedback ────────────────────────────────────────────────────────

const feedbackInput = z.object({
  scenario: z.string().min(1).max(200),
  target_words: z.array(z.string()).max(20),
  conversation: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() }))
    .min(1)
    .max(40),
  userApiKey: z.string().max(300).optional(),
  userApiKeys: providerKeysSchema,
});

export type RoleplayFeedback = {
  summary_vn: string;
  strengths_vn: string[];
  improvements_vn: string[];
  grammar_vn: string[];
  words_used: string[];
  score: number;
};

export const roleplayFeedback = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => feedbackInput.parse(input))
  .handler(async ({ data }): Promise<{ ok: true; data: RoleplayFeedback } | { ok: false; error: string }> => {
    const providerKeys = resolveKeys(data.userApiKeys, data.userApiKey);
    const transcript = data.conversation
      .map((m) => `${m.role === "user" ? "Learner" : "AI"}: ${m.content}`)
      .join("\n");
    const prompt = `Analyze this English role-play between a Vietnamese learner and an AI partner.
Scenario: "${data.scenario}"
Learner's vocabulary list (for reference): ${data.target_words.join(", ") || "(none)"}

Transcript:
${transcript}

EVALUATION RULES:
1. The scenario context is MOST IMPORTANT - evaluate based on NATURAL language for this specific scenario
2. The vocab list is OPTIONAL - only suggest using those words if they FIT the scenario context
3. If the vocab list contains words unrelated to the scenario (e.g., business words in a cafe scenario), DO NOT penalize the learner for not using them
4. Focus on grammar accuracy and appropriate vocabulary for the given scenario
5. Give feedback on naturalness and appropriateness for the specific role-play context

Provide detailed feedback.

Respond ONLY with JSON:
{
  "summary_vn": "1-2 câu tổng kết bằng tiếng Việt về cả từ vựng và ngữ pháp",
  "strengths_vn": ["điểm mạnh về từ vựng/ngữ pháp 1", "điểm mạnh 2"],
  "improvements_vn": ["gợi ý cải thiện về từ vựng/ngữ pháp 1", "gợi ý cải thiện 2"],
  "grammar_vn": ["lỗi ngữ pháp 1: câu đúng", "lỗi ngữ pháp 2: câu đúng"],
  "words_used": ["từ từ vocab list mà learner đã dùng một cách tự nhiên trong ngữ cảnh"],
  "score": 0-100
}

Grammar analysis requirements:
- Identify specific grammar mistakes (tense errors, article usage, prepositions, word order, etc.)
- For EACH mistake, provide ONE string in this exact format: "Loại lỗi: 'câu sai' → 'câu đúng' (giải thích ngắn)"
- Example strings in grammar_vn array:
  "Sai thì quá khứ: 'I go yesterday' → 'I went yesterday' (hành động đã xảy ra dùng quá khứ)"
  "Thiếu mạo từ: 'I have car' → 'I have a car' (danh từ đếm được cần mạo từ a/an)"
  "Sai giới từ: 'I arrive at Monday' → 'I arrive on Monday' (ngày trong tuần dùng on)"
- Return an array of strings, NOT objects
- If no grammar mistakes found, return empty array []
- Focus on common Vietnamese learner mistakes
- IMPORTANT: Consider the ROLE (who is speaking) before suggesting corrections. A customer saying "I'll take one cup of coffee" is NATURAL and CORRECT (it means "I will have/order"). Only correct actual errors, not stylistic choices.`;

    const ai = await callAI(
      { messages: [{ role: "user", content: prompt }], response_format: { type: "json_object" } },
      providerKeys,
    );
    if (!ai.ok) return ai;
    try {
      console.log("[roleplayFeedback] AI raw response:", ai.content);
      const parsed = JSON.parse(ai.content);
      console.log("[roleplayFeedback] Parsed grammar_vn:", parsed.grammar_vn);
      return {
        ok: true,
        data: {
          summary_vn: String(parsed.summary_vn || ""),
          strengths_vn: Array.isArray(parsed.strengths_vn) ? parsed.strengths_vn.map(String) : [],
          improvements_vn: Array.isArray(parsed.improvements_vn)
            ? parsed.improvements_vn.map(String)
            : [],
          grammar_vn: Array.isArray(parsed.grammar_vn) 
            ? parsed.grammar_vn.map((g: unknown) => {
                if (typeof g === 'string') return g;
                // Handle case where AI returns objects
                if (typeof g === 'object' && g !== null) {
                  const obj = g as Record<string, string>;
                  return Object.entries(obj).map(([k, v]) => `${k}: ${v}`).join(' → ');
                }
                return String(g);
              }) 
            : [],
          words_used: Array.isArray(parsed.words_used) ? parsed.words_used.map(String) : [],
          score: Math.max(0, Math.min(100, Number(parsed.score) || 0)),
        },
      };
    } catch (e) {
      console.error("Feedback parse failed:", e);
      return { ok: false, error: "AI trả về dữ liệu không hợp lệ" };
    }
  });

// ─── checkGrammar ────────────────────────────────────────────────────────────

const grammarInput = z.object({
  text: z.string().min(1).max(1000),
  userApiKey: z.string().max(300).optional(),
  userApiKeys: providerKeysSchema,
});

export type GrammarError = { wrong: string; fix: string; reason: string };
export type GrammarResult = {
  has_errors: boolean;
  corrected: string;
  errors: GrammarError[];
  encouragement: string;
};

export const checkGrammar = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => grammarInput.parse(input))
  .handler(async ({ data }): Promise<{ ok: true; data: GrammarResult } | { ok: false; error: string }> => {
    const providerKeys = resolveKeys(data.userApiKeys, data.userApiKey);
    const prompt = `You are an English grammar checker for a language learning app.
The user said: "${data.text}"

Respond ONLY in this exact JSON format, no markdown:
{
  "has_errors": true/false,
  "corrected": "full corrected sentence",
  "errors": [
    { "wrong": "text that is wrong", "fix": "corrected text", "reason": "brief explanation in Vietnamese" }
  ],
  "encouragement": "short positive feedback in Vietnamese (1 sentence)"
}

If no errors, errors array is empty and corrected = original sentence.`;

    const ai = await callAI(
      { messages: [{ role: "user", content: prompt }], response_format: { type: "json_object" } },
      providerKeys,
    );
    if (!ai.ok) return ai;
    try {
      const parsed = JSON.parse(ai.content);
      const result: GrammarResult = {
        has_errors: Boolean(parsed.has_errors),
        corrected: String(parsed.corrected || data.text),
        errors: Array.isArray(parsed.errors)
          ? parsed.errors.map((e: { wrong?: unknown; fix?: unknown; reason?: unknown }) => ({
              wrong: String(e.wrong || ""),
              fix: String(e.fix || ""),
              reason: String(e.reason || ""),
            }))
          : [],
        encouragement: String(parsed.encouragement || ""),
      };
      return { ok: true, data: result };
    } catch (e) {
      console.error("Grammar parse failed:", e);
      return { ok: false, error: "AI trả về dữ liệu không hợp lệ" };
    }
  });

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Merge new multi-key list with legacy single key (backward compat).
 * New multi-key list takes priority; legacy key added as google if not present.
 */
function resolveKeys(
  multiKeys?: { provider: string; key: string }[] | null,
  legacyKey?: string | null,
): ProviderKey[] {
  const keys: ProviderKey[] = [...(multiKeys ?? [])];
  // Add legacy google key if not already in the list
  if (legacyKey && legacyKey.length > 10) {
    const hasGoogle = keys.some((k) => k.provider === "google");
    if (!hasGoogle) {
      keys.unshift({ provider: "google", key: legacyKey });
    }
  }
  return keys;
}
