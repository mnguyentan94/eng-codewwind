import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, X, Send, RotateCw, Sparkles, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { checkGrammar, type GrammarResult } from "@/server/ai.functions";
import { getProviderKeyList } from "@/lib/userApiKey";
import { toast } from "sonner";

type Props = {
  onClose: () => void;
  onSend: (text: string) => void;
};

type Stage = "record" | "transcript" | "checking" | "result" | "reread";

// Web Speech API typing (loose, browser-only)
type SR = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function getSR(): (new () => SR) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isVoiceSupported() {
  return getSR() !== null;
}

function similarity(a: string, b: string): number {
  const norm = (s: string) =>
    s.toLowerCase().replace(/[^a-z0-9\s']/g, "").split(/\s+/).filter(Boolean);
  const A = norm(a);
  const B = norm(b);
  if (A.length === 0 || B.length === 0) return 0;
  const setA = new Set(A);
  let overlap = 0;
  for (const w of B) if (setA.has(w)) overlap++;
  return overlap / Math.max(A.length, B.length);
}

export function VoicePanel({ onClose, onSend }: Props) {
  const SRClass = getSR();
  const [stage, setStage] = useState<Stage>("record");
  const [recording, setRecording] = useState(false);
  const [interim, setInterim] = useState("");
  const [transcript, setTranscript] = useState("");
  const [result, setResult] = useState<GrammarResult | null>(null);
  const [rereadTranscript, setRereadTranscript] = useState("");
  const [rereadAttempts, setRereadAttempts] = useState(0);
  const [rereadPassed, setRereadPassed] = useState(false);
  const recRef = useRef<SR | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      try { recRef.current?.abort(); } catch { /* noop */ }
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    };
  }, []);

  if (!SRClass) return null;

  const armSilenceTimer = () => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    silenceTimerRef.current = setTimeout(() => {
      try { recRef.current?.stop(); } catch { /* noop */ }
    }, 5000);
  };

  const startRecording = (mode: "main" | "reread") => {
    const rec = new SRClass();
    rec.lang = "en-US";
    rec.continuous = true;
    rec.interimResults = true;
    let finalText = "";
    rec.onresult = (e) => {
      let interimText = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        const t = r[0].transcript;
        if (r.isFinal) finalText += t + " ";
        else interimText += t;
      }
      setInterim(interimText);
      armSilenceTimer();
      if (finalText) {
        if (mode === "main") setTranscript((finalText + interimText).trim());
      }
    };
    rec.onerror = (e) => {
      if (e.error !== "aborted" && e.error !== "no-speech") {
        toast.error(`Lỗi mic: ${e.error}`);
      }
    };
    rec.onend = () => {
      setRecording(false);
      setInterim("");
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      const text = finalText.trim();
      if (mode === "main") {
        if (text) {
          setTranscript(text);
          setStage("transcript");
        } else if (!transcript) {
          // nothing captured
        } else {
          setStage("transcript");
        }
      } else {
        setRereadTranscript(text);
        if (result?.corrected) {
          const sim = similarity(text, result.corrected);
          const attempts = rereadAttempts + 1;
          setRereadAttempts(attempts);
          if (sim >= 0.8) {
            setRereadPassed(true);
            toast.success("✓ Tốt lắm!");
          } else if (attempts >= 3) {
            setRereadPassed(true); // unlock after 3
            toast.message("Đã thử 3 lần — sẵn sàng gửi.");
          } else {
            toast.message(`Thử lại nhé! (${attempts}/3)`);
          }
        }
      }
    };
    recRef.current = rec;
    setRecording(true);
    setInterim("");
    if (mode === "main") {
      setTranscript("");
      setStage("record");
    }
    try {
      rec.start();
      armSilenceTimer();
    } catch (e) {
      setRecording(false);
      toast.error("Không khởi động được mic");
      console.error(e);
    }
  };

  const stopRecording = () => {
    try { recRef.current?.stop(); } catch { /* noop */ }
  };

  const reset = () => {
    stopRecording();
    setTranscript("");
    setInterim("");
    setResult(null);
    setRereadTranscript("");
    setRereadAttempts(0);
    setRereadPassed(false);
    setStage("record");
  };

  const runGrammarCheck = async () => {
    if (!transcript.trim()) return;
    setStage("checking");
    const res = await checkGrammar({ data: { text: transcript.trim(), userApiKeys: getProviderKeyList() } });
    if (!res.ok) {
      toast.error(res.error);
      setStage("transcript");
      return;
    }
    setResult(res.data);
    if (!res.data.has_errors) {
      setRereadPassed(true);
      setStage("result");
    } else {
      setStage("result");
    }
  };

  const handleSend = () => {
    const text = (result?.corrected || transcript).trim();
    if (!text) return;
    onSend(text);
    onClose();
  };

  // Highlight diff between original & corrected by word
  const renderDiff = (text: string, errors: { wrong: string; fix: string }[], kind: "wrong" | "fix") => {
    let html = text;
    for (const err of errors) {
      const needle = kind === "wrong" ? err.wrong : err.fix;
      if (!needle) continue;
      const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const cls =
        kind === "wrong"
          ? "bg-destructive/15 text-destructive font-semibold rounded px-0.5"
          : "bg-success/15 text-success font-semibold rounded px-0.5";
      html = html.replace(new RegExp(`(${escaped})`, "i"), `<mark class="${cls}">$1</mark>`);
    }
    return <span dangerouslySetInnerHTML={{ __html: html }} />;
  };

  return (
    <div className="mb-2 rounded-2xl border-2 border-primary/30 bg-card p-4 shadow-[var(--shadow-elegant)] animate-slide-up">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold text-foreground">
          <Mic className="h-4 w-4 text-primary" />
          Voice Input
        </div>
        <button onClick={onClose} className="rounded-full p-1 hover:bg-secondary" aria-label="Close">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Stage: record */}
      {stage === "record" && (
        <div className="flex flex-col items-center gap-3 py-4">
          <button
            onClick={() => (recording ? stopRecording() : startRecording("main"))}
            className={`relative flex h-20 w-20 items-center justify-center rounded-full text-primary-foreground transition-all ${
              recording
                ? "bg-destructive shadow-[0_0_0_8px_hsl(var(--destructive)/0.2)]"
                : "bg-[image:var(--gradient-primary)] hover:scale-105"
            }`}
          >
            {recording && <span className="absolute inset-0 animate-ping rounded-full bg-destructive/40" />}
            {recording ? <MicOff className="relative h-8 w-8" /> : <Mic className="relative h-8 w-8" />}
          </button>
          <div className="text-center text-sm text-muted-foreground">
            {recording ? "Đang nghe... bấm để dừng (tự dừng sau 5s im lặng)" : "Bấm mic và nói bằng tiếng Anh"}
          </div>
          {interim && (
            <div className="min-h-[2rem] w-full rounded-lg bg-muted px-3 py-2 text-sm italic text-muted-foreground">
              {interim}
            </div>
          )}
        </div>
      )}

      {/* Stage: transcript */}
      {stage === "transcript" && (
        <div className="space-y-3">
          <div className="text-xs font-semibold text-muted-foreground">Transcript (sửa nếu cần):</div>
          <Textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            rows={3}
            className="resize-none"
          />
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => { reset(); startRecording("main"); }} className="flex-1 gap-2">
              <RotateCw className="h-4 w-4" /> Ghi lại
            </Button>
            <Button onClick={runGrammarCheck} disabled={!transcript.trim()} className="flex-1 gap-2">
              <Sparkles className="h-4 w-4" /> Check Grammar
            </Button>
          </div>
        </div>
      )}

      {/* Stage: checking */}
      {stage === "checking" && (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          Đang kiểm tra ngữ pháp...
        </div>
      )}

      {/* Stage: result */}
      {stage === "result" && result && (
        <div className="space-y-3">
          {!result.has_errors ? (
            <div className="rounded-xl bg-success/10 p-3 text-sm">
              <div className="font-bold text-success">✓ Câu hoàn toàn đúng!</div>
              {result.encouragement && <div className="mt-1 text-foreground">{result.encouragement}</div>}
            </div>
          ) : (
            <>
              <div className="space-y-2 rounded-xl bg-muted/50 p-3 text-sm">
                <div>
                  <div className="text-xs font-semibold text-muted-foreground">Câu của bạn:</div>
                  <div className="text-foreground">{renderDiff(transcript, result.errors, "wrong")}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-muted-foreground">Câu đúng:</div>
                  <div className="font-medium text-foreground">
                    {renderDiff(result.corrected, result.errors, "fix")}
                  </div>
                </div>
              </div>
              {result.errors.length > 0 && (
                <ul className="space-y-1.5 text-xs">
                  {result.errors.map((er, i) => (
                    <li key={i} className="rounded-lg bg-card p-2">
                      <span className="text-destructive line-through">{er.wrong}</span>
                      {" → "}
                      <span className="font-semibold text-success">{er.fix}</span>
                      {er.reason && <div className="mt-0.5 text-muted-foreground">{er.reason}</div>}
                    </li>
                  ))}
                </ul>
              )}
              {result.encouragement && (
                <div className="text-xs italic text-muted-foreground">{result.encouragement}</div>
              )}

              {/* Reread block */}
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-3">
                <div className="text-xs font-semibold text-muted-foreground">Đọc lại câu đúng:</div>
                <div className="my-2 text-base font-bold text-foreground">{result.corrected}</div>
                <Button
                  onClick={() => (recording ? stopRecording() : startRecording("reread"))}
                  variant={recording ? "destructive" : "outline"}
                  size="sm"
                  className="w-full gap-2"
                  disabled={rereadPassed && rereadAttempts === 0}
                >
                  {recording ? (
                    <><MicOff className="h-4 w-4" /> Dừng</>
                  ) : (
                    <><Mic className="h-4 w-4" /> 🎙 Đọc lại câu này {rereadAttempts > 0 && `(${rereadAttempts}/3)`}</>
                  )}
                </Button>
                {rereadTranscript && (
                  <div className="mt-2 text-xs">
                    <span className="text-muted-foreground">Bạn đọc: </span>
                    <span className="italic">{rereadTranscript}</span>
                  </div>
                )}
                {rereadPassed && (
                  <div className="mt-2 flex items-center gap-1 text-xs font-semibold text-success">
                    <Check className="h-3 w-3" /> Sẵn sàng gửi
                  </div>
                )}
              </div>
            </>
          )}

          <div className="flex gap-2">
            <Button variant="outline" onClick={reset} className="gap-2">
              <RotateCw className="h-4 w-4" /> Ghi lại
            </Button>
            <Button onClick={handleSend} disabled={!rereadPassed} className="flex-1 gap-2">
              <Send className="h-4 w-4" /> Gửi
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}