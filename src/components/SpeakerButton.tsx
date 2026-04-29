import { Volume2 } from "lucide-react";
import { useState, type MouseEvent } from "react";

type Variant = "uk" | "us";

function pickVoice(lang: "en-GB" | "en-US"): SpeechSynthesisVoice | undefined {
  if (typeof window === "undefined" || !window.speechSynthesis) return undefined;
  const voices = window.speechSynthesis.getVoices();
  // Exact match first
  const exact = voices.find((v) => v.lang === lang);
  if (exact) return exact;
  // Loose: en-GB → any 'en-GB' or 'en_GB'; fall back to any English
  const loose = voices.find((v) => v.lang.replace("_", "-").toLowerCase() === lang.toLowerCase());
  if (loose) return loose;
  return voices.find((v) => v.lang.toLowerCase().startsWith("en"));
}

function SingleSpeaker({
  text,
  variant,
  size,
}: {
  text: string;
  variant: Variant;
  size: "sm" | "md";
}) {
  const [playing, setPlaying] = useState(false);
  const lang = variant === "uk" ? "en-GB" : "en-US";
  const flag = variant === "uk" ? "🇬🇧" : "🇺🇸";

  const speak = (e?: MouseEvent) => {
    e?.stopPropagation();
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const clean = text.replace(/\*\*/g, "");
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = lang;
    const v = pickVoice(lang);
    if (v) u.voice = v;
    u.rate = 0.95;
    u.onend = () => setPlaying(false);
    u.onerror = () => setPlaying(false);
    setPlaying(true);
    window.speechSynthesis.speak(u);
  };

  const dim = size === "sm" ? "h-7 min-w-7 px-1.5" : "h-9 min-w-9 px-2";
  const icon = size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5";
  const flagSize = size === "sm" ? "text-[10px]" : "text-xs";

  return (
    <button
      type="button"
      onClick={speak}
      aria-label={`Phát âm ${variant === "uk" ? "Anh-Anh" : "Anh-Mỹ"}`}
      title={variant === "uk" ? "Anh-Anh (UK)" : "Anh-Mỹ (US)"}
      className={`inline-flex ${dim} shrink-0 items-center justify-center gap-1 rounded-full bg-accent text-accent-foreground transition-transform hover:scale-105 ${
        playing ? "pulse-ring" : ""
      }`}
    >
      <Volume2 className={icon} />
      <span className={`${flagSize} leading-none`}>{flag}</span>
    </button>
  );
}

export function SpeakerButton({
  text,
  size = "md",
  variant,
}: {
  text: string;
  size?: "sm" | "md";
  /** If set, render only one variant. Otherwise render both UK and US. */
  variant?: Variant;
}) {
  if (variant) return <SingleSpeaker text={text} variant={variant} size={size} />;
  return (
    <div className="inline-flex items-center gap-1">
      <SingleSpeaker text={text} variant="uk" size={size} />
      <SingleSpeaker text={text} variant="us" size={size} />
    </div>
  );
}