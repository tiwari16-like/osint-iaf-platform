/**
 * AssistantWidget — MONK EYE Field Assistant (n8n-backed via FastAPI proxy).
 * - Never exposes n8n webhook URL or Basic Auth to the frontend.
 * - Checks GET /api/v1/assistant/status on mount.
 * - Shows honest disabled/not_configured state when N8N_CHAT_ENABLED=false.
 * - Displays security warning against submitting classified/sensitive data.
 */
import { FormEvent, useEffect, useRef, useState } from "react";
import { AlertTriangle, MessageSquare, Send, X } from "lucide-react";
import { fetchAssistantStatus, sendAssistantMessage } from "../services/api";
import type { AssistantStatus, ModuleId } from "../types";

interface ChatMessage {
  id: string;
  role: "assistant" | "user" | "error";
  text: string;
}

const SUGGESTED_PROMPTS = [
  "Explain the current module.",
  "How should I interpret a source credibility score?",
  "Explain the difference between a live source and simulated data.",
  "What evidence should I inspect before generating a brief?",
];

export function AssistantWidget({ activeModule }: { activeModule: ModuleId }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "MONK EYE Field Assistant ready. I can explain platform modules, heuristic scoring, and evidence workflows. I do not have direct access to live database records unless configured in n8n.",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const sessionIdRef = useRef<string>(`me-${Math.random().toString(36).slice(2, 10)}`);

  useEffect(() => {
    let mounted = true;
    fetchAssistantStatus()
      .then((s) => {
        if (mounted) setStatus(s);
      })
      .catch(() => {
        if (mounted) setStatus({ enabled: false, provider: "n8n", status: "not_configured" });
      });
    return () => {
      mounted = false;
    };
  }, []);

  const isConfigured = status?.enabled && status?.status === "configured";

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput("");
    setSending(true);

    try {
      const res = await sendAssistantMessage({
        action: "sendMessage",
        chatInput: text,
        sessionId: sessionIdRef.current,
        metadata: { product: "MONK EYE", activeModule },
      });
      const reply = res.output ?? res.text ?? res.message ?? "No response returned by assistant.";
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", text: reply },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "error",
          text: err instanceof Error ? err.message : "Assistant request failed.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleSend();
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open MONK EYE Field Assistant"
          className="me-btn me-btn-primary shadow-lg px-4 py-2.5 rounded-full"
          style={{
            background: "var(--me-panel)",
            borderColor: isConfigured ? "var(--me-cyan)" : "var(--me-border)",
            color: isConfigured ? "var(--me-cyan)" : "var(--me-text)",
          }}
        >
          <MessageSquare size={15} />
          <span className="me-mono text-[11px]">FIELD ASSISTANT</span>
          <span
            className="rounded-full"
            style={{
              width: 7,
              height: 7,
              background: isConfigured ? "var(--me-cyan)" : "var(--me-amber)",
            }}
          />
        </button>
      ) : (
        <section
          aria-label="MONK EYE Field Assistant"
          className="me-panel shadow-2xl flex flex-col overflow-hidden"
          style={{
            width: "min(370px, calc(100vw - 2rem))",
            height: "min(520px, calc(100vh - 5rem))",
            background: "var(--me-ink)",
            borderColor: "var(--me-border)",
          }}
        >
          {/* Header */}
          <div
            className="px-4 py-3 flex items-center justify-between"
            style={{ background: "var(--me-panel)", borderBottom: "1px solid var(--me-border)" }}
          >
            <div>
              <div className="me-mono text-[11px] font-semibold" style={{ color: "var(--me-cyan)" }}>
                MONK EYE ASSISTANT
              </div>
              <div className="me-mono text-[9px]" style={{ color: isConfigured ? "var(--me-cyan)" : "var(--me-amber)" }}>
                n8n Proxy · {isConfigured ? "CONFIGURED" : "AWAITING N8N CONFIGURATION"}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="p-1 rounded hover:bg-[#080D14]"
              style={{ color: "var(--me-muted)" }}
            >
              <X size={15} />
            </button>
          </div>

          {/* Security Warning */}
          <div
            className="px-3 py-2 flex items-start gap-2 text-[10px]"
            style={{
              background: "color-mix(in srgb, var(--me-amber) 10%, var(--me-abyss))",
              borderBottom: "1px solid var(--me-border)",
              color: "var(--me-amber)",
            }}
          >
            <AlertTriangle size={12} className="shrink-0 mt-0.5" />
            <span>
              Do not enter classified, confidential, personal, or operationally restricted information.
            </span>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-lg p-2.5 leading-relaxed ${
                  m.role === "user"
                    ? "ml-6"
                    : m.role === "error"
                    ? "me-badge-vermil"
                    : "mr-4"
                }`}
                style={
                  m.role === "user"
                    ? {
                        background: "color-mix(in srgb, var(--me-cyan) 15%, var(--me-panel))",
                        border: "1px solid color-mix(in srgb, var(--me-cyan) 30%, transparent)",
                        color: "var(--me-text)",
                      }
                    : m.role === "assistant"
                    ? {
                        background: "var(--me-panel)",
                        border: "1px solid var(--me-border)",
                        color: "var(--me-text)",
                      }
                    : undefined
                }
              >
                {m.text}
              </div>
            ))}

            {/* Suggested prompts */}
            {messages.length === 1 && (
              <div className="space-y-1.5 pt-1">
                <div className="me-mono text-[9px] uppercase" style={{ color: "var(--me-muted)" }}>
                  Suggested Prompts
                </div>
                {SUGGESTED_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={!isConfigured || sending}
                    onClick={() => void handleSend(p)}
                    className="w-full text-left rounded px-2.5 py-1.5 text-[11px] me-transition disabled:opacity-50"
                    style={{
                      background: "var(--me-abyss)",
                      border: "1px solid var(--me-border)",
                      color: "var(--me-cyan)",
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={onSubmit}
            className="p-2.5 flex gap-2"
            style={{ borderTop: "1px solid var(--me-border)", background: "var(--me-panel)" }}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={!isConfigured || sending}
              placeholder={
                isConfigured
                  ? "Ask about MONK EYE workflows..."
                  : "Assistant disabled (set N8N_CHAT_ENABLED=true)"
              }
              className="me-input text-xs"
            />
            <button
              type="submit"
              disabled={!isConfigured || sending || !input.trim()}
              aria-label="Send message"
              className="me-btn me-btn-primary shrink-0 px-3"
            >
              <Send size={13} />
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
