import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Key, ExternalLink, Check, Trash2, Eye, EyeOff, Sparkles, Shield, Zap, ChevronDown, ChevronUp } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  type AIProvider,
  getMultiApiKeys,
  setProviderKey,
  PROVIDER_INFO,
  debugApiKeys,
} from "@/lib/userApiKey";
import { toast } from "sonner";

export const Route = createFileRoute("/settings")({
  component: () => (
    <AppShell>
      <SettingsPage />
    </AppShell>
  ),
});

const PROVIDER_ORDER: AIProvider[] = ["openrouter", "google", "groq", "mistral"];

function SettingsPage() {
  const [keys, setKeys] = useState<Partial<Record<AIProvider, string>>>({});
  const [show, setShow] = useState<Partial<Record<AIProvider, boolean>>>({});
  const [expanded, setExpanded] = useState<Partial<Record<AIProvider, boolean>>>({
    openrouter: true,
  });

  useEffect(() => {
    setKeys(getMultiApiKeys());
  }, []);

  const activeCount = PROVIDER_ORDER.filter((p) => keys[p] && keys[p]!.length > 10).length;

  const save = (provider: AIProvider) => {
    const val = (keys[provider] ?? "").trim();
    const info = PROVIDER_INFO[provider];
    if (val && info.keyPrefix && !val.startsWith(info.keyPrefix)) {
      toast.error(`${info.name} key thường bắt đầu bằng "${info.keyPrefix}..." — kiểm tra lại nhé.`);
      return;
    }
    setProviderKey(provider, val);
    toast.success(val ? `✅ Đã lưu ${info.name} key!` : `Đã xoá ${info.name} key`);
  };

  const remove = (provider: AIProvider) => {
    setProviderKey(provider, "");
    setKeys((prev) => ({ ...prev, [provider]: "" }));
    toast.success(`Đã xoá ${PROVIDER_INFO[provider].name} key`);
  };

  const toggleExpand = (provider: AIProvider) => {
    setExpanded((prev) => ({ ...prev, [provider]: !prev[provider] }));
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-10">
      <div className="mb-6 flex items-center gap-2">
        <Key className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">Cài đặt API Key</h1>
      </div>

      {/* Status banner */}
      <div className={`mb-6 flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold ${
        activeCount >= 2
          ? "bg-success/10 text-success"
          : activeCount === 1
          ? "bg-primary/10 text-primary"
          : "bg-destructive/10 text-destructive"
      }`}>
        <Zap className="h-4 w-4 shrink-0" />
        {activeCount === 0 && "⚠️ Chưa có key nào — thêm ít nhất 1 key để dùng AI"}
        {activeCount === 1 && "✓ Có 1 provider đang hoạt động"}
        {activeCount >= 2 && `✓ ${activeCount} providers đang hoạt động — AI sẽ tự chuyển khi 1 bên hết quota!`}
      </div>

      {/* Priority info */}
      <div className="mb-4 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground flex items-start gap-2">
        <Shield className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>
          <strong className="text-foreground">Thứ tự ưu tiên:</strong> OpenRouter → Google → Groq → Mistral.
          Khi một provider bị 429 (hết quota tạm thời), app tự động chuyển sang provider tiếp theo.
          Keys được lưu cục bộ trong trình duyệt, không gửi lên server.
        </span>
      </div>

      {/* Provider cards */}
      <div className="space-y-3">
        {PROVIDER_ORDER.map((provider, idx) => {
          const info = PROVIDER_INFO[provider];
          const currentKey = keys[provider] ?? "";
          const isActive = currentKey.length > 10;
          const isExpanded = expanded[provider] ?? false;
          const isVisible = show[provider] ?? false;

          return (
            <div
              key={provider}
              className={`rounded-2xl border-2 bg-card shadow-[var(--shadow-card)] transition-all ${
                isActive ? "border-success/40" : "border-border"
              }`}
            >
              {/* Header */}
              <button
                type="button"
                onClick={() => toggleExpand(provider)}
                className="flex w-full items-center gap-3 px-5 py-4 text-left"
              >
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  isActive
                    ? "bg-success text-success-foreground"
                    : "bg-secondary text-muted-foreground"
                }`}>
                  {isActive ? <Check className="h-4 w-4" /> : idx + 1}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-foreground">{info.name}</span>
                    {isActive && (
                      <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success">
                        Đang dùng
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">{info.freeQuota}</div>
                </div>
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </button>

              {/* Expanded content */}
              {isExpanded && (
                <div className="border-t border-border px-5 pb-5 pt-4 space-y-4">
                  {/* Key input */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      API Key
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Input
                          type={isVisible ? "text" : "password"}
                          value={currentKey}
                          onChange={(e) =>
                            setKeys((prev) => ({ ...prev, [provider]: e.target.value }))
                          }
                          placeholder={info.placeholder}
                          className="pr-10 font-mono text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShow((prev) => ({ ...prev, [provider]: !prev[provider] }))}
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                          aria-label={isVisible ? "Ẩn" : "Hiện"}
                        >
                          {isVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => save(provider)}
                        className="flex-1 gap-2"
                        disabled={!currentKey.trim()}
                      >
                        <Check className="h-4 w-4" /> Lưu key
                      </Button>
                      {isActive && (
                        <Button onClick={() => remove(provider)} variant="outline" className="gap-2">
                          <Trash2 className="h-4 w-4" /> Xoá
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Guide steps */}
                  <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                    <div className="mb-2 flex items-center gap-2 text-xs font-bold text-foreground">
                      <Sparkles className="h-3.5 w-3.5 text-primary" />
                      Cách lấy key (miễn phí)
                    </div>
                    <ol className="space-y-1.5">
                      {info.guideSteps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-foreground">
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                            {i + 1}
                          </span>
                          {step}
                        </li>
                      ))}
                    </ol>
                    <a
                      href={info.signupUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary underline"
                    >
                      Mở {info.name} <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Debug button */}
      <div className="mt-4 flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            debugApiKeys();
            toast.info("Đã log API keys ra console. Bấm F12 → Console để xem.");
          }}
          className="gap-2"
        >
          <Key className="h-3.5 w-3.5" /> Debug API Keys
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            localStorage.removeItem("engpath-ai-keys");
            setKeys({});
            toast.success("Đã xóa tất cả API keys");
          }}
          className="gap-2 text-destructive hover:text-destructive"
        >
          <Trash2 className="h-3.5 w-3.5" /> Xóa tất cả keys
        </Button>
      </div>

      {/* Comparison table */}
      <div className="mt-6 rounded-2xl bg-card p-5 shadow-[var(--shadow-card)]">
        <h3 className="mb-3 text-sm font-bold text-foreground">📊 So sánh nhanh</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border">
                <th className="pb-2 text-left font-semibold text-muted-foreground">Provider</th>
                <th className="pb-2 text-left font-semibold text-muted-foreground">Model</th>
                <th className="pb-2 text-left font-semibold text-muted-foreground">Quota miễn phí</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {PROVIDER_ORDER.map((p) => {
                const info = PROVIDER_INFO[p];
                const isActive = (keys[p] ?? "").length > 10;
                return (
                  <tr key={p} className={isActive ? "bg-success/5" : ""}>
                    <td className="py-2 font-medium text-foreground">
                      {isActive && <span className="mr-1 text-success">✓</span>}
                      {info.shortName}
                    </td>
                    <td className="py-2 font-mono text-muted-foreground">{info.model.split("/").pop()}</td>
                    <td className="py-2 text-muted-foreground">{info.freeQuota.split(" — ")[0]}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">
          💡 Thêm nhiều key = ít bị gián đoạn hơn. Khi Google hết 1500 req/ngày, Groq (14,400 req) sẽ tự động tiếp nhận.
        </p>
      </div>
    </div>
  );
}