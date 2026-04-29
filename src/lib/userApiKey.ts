// Supported AI providers
export type AIProvider = "google" | "groq" | "openrouter" | "mistral";

export type ProviderKey = {
  provider: AIProvider;
  key: string;
};

export type MultiApiKeys = Partial<Record<AIProvider, string>>;

const STORAGE_KEY = "engpath-ai-keys";

// Legacy key (backward compat)
const LEGACY_KEY = "engpath-google-ai-key";

function migrateLegacy(): void {
  if (typeof window === "undefined") return;
  const legacy = localStorage.getItem(LEGACY_KEY);
  if (legacy) {
    const current = getMultiApiKeys();
    if (!current.google) {
      setProviderKey("google", legacy);
    }
    localStorage.removeItem(LEGACY_KEY);
  }
}

export function getMultiApiKeys(): MultiApiKeys {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as MultiApiKeys) : {};
  } catch {
    return {};
  }
}

export function setProviderKey(provider: AIProvider, key: string): void {
  if (typeof window === "undefined") return;
  const keys = getMultiApiKeys();
  if (key.trim()) {
    keys[provider] = key.trim();
  } else {
    delete keys[provider];
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
}

/**
 * Returns ordered list of { provider, key } to try, from localStorage.
 * Priority: google → groq → openrouter → mistral
 */
export function getProviderKeyList(): ProviderKey[] {
  migrateLegacy();
  const keys = getMultiApiKeys();
  // Priority: OpenRouter first (highest free quota), then Google, Groq, Mistral
  const ORDER: AIProvider[] = ["openrouter", "google", "groq", "mistral"];
  return ORDER
    .filter((p) => keys[p] && keys[p]!.trim().length > 10)
    .map((p) => ({
      provider: p,
      key: keys[p]!.trim(),
    }));
}

/**
 * Debug helper: Log all keys to console (masked for security)
 */
export function debugApiKeys(): void {
  if (typeof window === "undefined") return;
  const keys = getMultiApiKeys();
  console.log("[API Keys Debug]");
  Object.entries(keys).forEach(([provider, key]) => {
    if (key && key.length > 10) {
      const masked = key.slice(0, 8) + "..." + key.slice(-4);
      const length = key.length;
      const hasWhitespace = key !== key.trim();
      console.log(`  ${provider}: ${masked} (len=${length}, trimmed=${!hasWhitespace})`);
    }
  });
}

/** Backward compat for existing code */
export function getUserApiKey(): string {
  migrateLegacy();
  return getMultiApiKeys().google ?? "";
}

/** Backward compat for existing code */
export function setUserApiKey(key: string): void {
  setProviderKey("google", key);
}

export function hasUserApiKey(): boolean {
  return getProviderKeyList().length > 0;
}

export const PROVIDER_INFO: Record<
  AIProvider,
  {
    name: string;
    shortName: string;
    keyPrefix: string;
    placeholder: string;
    model: string;
    freeQuota: string;
    signupUrl: string;
    guideSteps: string[];
  }
> = {
  google: {
    name: "Google AI Studio",
    shortName: "Google Gemini",
    keyPrefix: "AIza",
    placeholder: "AIzaSy...",
    model: "gemini-2.0-flash",
    freeQuota: "1,500 req/ngày — Gemini 2.0 Flash",
    signupUrl: "https://aistudio.google.com/apikey",
    guideSteps: [
      "Mở Google AI Studio → API Keys",
      "Bấm + Create API key → chọn project",
      "Copy key bắt đầu bằng AIza...",
    ],
  },
  groq: {
    name: "Groq",
    shortName: "Groq (Llama)",
    keyPrefix: "gsk_",
    placeholder: "gsk_...",
    model: "llama-3.3-70b-versatile",
    freeQuota: "14,400 req/ngày — Llama 3.3 70B (siêu nhanh)",
    signupUrl: "https://console.groq.com/keys",
    guideSteps: [
      "Đăng ký tại console.groq.com",
      "Vào API Keys → Create API key",
      "Copy key bắt đầu bằng gsk_...",
    ],
  },
  openrouter: {
    name: "OpenRouter",
    shortName: "OpenRouter",
    keyPrefix: "sk-or-",
    placeholder: "sk-or-...",
    model: "meta-llama/llama-3.3-70b-instruct:free",
    freeQuota: "Free models — Llama 3.3 70B, DeepSeek V3...",
    signupUrl: "https://openrouter.ai/keys",
    guideSteps: [
      "Đăng ký tại openrouter.ai",
      "Vào Keys → Create Key",
      "Copy key bắt đầu bằng sk-or-...",
    ],
  },
  mistral: {
    name: "Mistral AI",
    shortName: "Mistral",
    keyPrefix: "",
    placeholder: "Nhập Mistral API key...",
    model: "mistral-small-latest",
    freeQuota: "1B token/tháng — Mistral Small (miễn phí)",
    signupUrl: "https://console.mistral.ai/api-keys",
    guideSteps: [
      "Đăng ký tại console.mistral.ai",
      "Vào API Keys → Create new key",
      "Copy key và dán vào đây",
    ],
  },
};