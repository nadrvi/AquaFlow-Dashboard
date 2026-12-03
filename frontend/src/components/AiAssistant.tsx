import React, { useState, useRef, useEffect } from "react";
import { X, Send, Bot, Loader2, Sparkles } from "lucide-react";
import { API_BASE_URL } from "../api";

interface Chat {
  sender: "ai" | "user";
  text: string;
}

interface AiAssistantProps {
  user?: {
    nama?: string | null;
    email?: string | null;
  } | null;
  currentTable?: string | null;
}

export default function AiAssistant({ user, currentTable }: AiAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<Chat[]>([
    {
      sender: "ai",
      text: `Halo ${user?.nama || "bos"}! Gua AquaBot. Mau gua bantu cek data toko atau kelola katalog ikan?`,
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [input]);

  useEffect(() => {
    setMessages([
      {
        sender: "ai",
        text: `Halo ${user?.nama || "bos"}! Gua AquaBot. Mau gua bantu cek data toko atau kelola katalog ikan?`,
      },
    ]);
  }, [user?.nama, user?.email]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userText = input.trim();
    const historyBeforeSend = messages.slice(-8);

    setMessages((prev) => [...prev, { sender: "user", text: userText }]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/ai-chat`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userText,
          history: historyBeforeSend,
          user: {
            nama: user?.nama || null,
            email: user?.email || null,
          },
          currentTable: currentTable || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.reply || data?.message || "Backend error");
      }

      setMessages((prev) => [
        ...prev,
        {
          sender: "ai",
          text: data.reply || "Aduh bro, AquaBot belum dapet jawaban.",
        },
      ]);

      if (data.shouldRefresh) {
        window.dispatchEvent(
          new CustomEvent("aquaflow:data-updated", {
            detail: { tableName: data.table },
          }),
        );
      }
    } catch (err) {
      console.error("Error AI Chat:", err);
      setMessages((prev) => [
        ...prev,
        {
          sender: "ai",
          text:
            err instanceof Error
              ? `Server lagi bermasalah bro: ${err.message}`
              : "Server sibuk bro, coba lagi ya.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 font-sans select-none flex flex-col items-end">
      {isOpen && (
        <div
          className="bg-white w-80 sm:w-[400px] rounded-[32px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.3)] border border-slate-100 flex flex-col overflow-hidden mb-4 h-[550px]
          animate-in fade-in zoom-in-95 slide-in-from-bottom-10 duration-300 ease-out origin-bottom-right"
        >
          <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 p-5 flex justify-between items-center border-b border-white/5">
            <div className="flex items-center gap-3">
              <div className="bg-blue-500/20 p-2 rounded-xl border border-blue-400/20">
                <Bot className="text-blue-400" size={24} />
              </div>

              <div>
                <h3 className="font-black text-white text-sm tracking-tight italic">
                  AquaBot <span className="text-blue-400 font-black">PRO</span>
                </h3>

                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                    OpenRouter Active
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => setIsOpen(false)}
              className="bg-slate-700/50 hover:bg-red-500/20 p-2 rounded-full transition-all group active:scale-90"
            >
              <X
                size={18}
                className="text-slate-400 group-hover:text-red-400"
              />
            </button>
          </div>

          <div className="flex-1 p-6 overflow-y-auto bg-[#F8FAFC] space-y-4 custom-scrollbar">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-3 animate-in fade-in slide-in-from-bottom-2 duration-500 fill-mode-both ${
                  msg.sender === "user" ? "justify-end" : "justify-start"
                }`}
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                {msg.sender === "ai" && (
                  <div className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center shrink-0 border border-slate-100 mt-1">
                    <Sparkles size={14} className="text-blue-500" />
                  </div>
                )}

                <div
                  className={`p-4 rounded-[22px] max-w-[80%] text-sm leading-relaxed whitespace-pre-wrap transition-all duration-300 ${
                    msg.sender === "user"
                      ? "bg-blue-600 text-white rounded-br-none shadow-blue-200 shadow-xl hover:-translate-y-0.5"
                      : "bg-white border border-slate-200 text-slate-700 rounded-bl-none shadow-sm hover:border-blue-200"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-2 items-center text-blue-600 text-xs font-black animate-pulse ml-11 tracking-widest italic">
                AQUABOT LAGI MIKIR...
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="p-4 bg-white border-t border-slate-100">
            <div className="bg-slate-50 rounded-2xl flex items-end gap-2 p-2 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-50 transition-all border border-slate-200 focus-within:border-blue-400 group">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Tanya apa aja ke AquaBot..."
                className="flex-1 bg-transparent border-none focus:ring-0 text-sm py-2 px-3 outline-none resize-none max-h-32 text-slate-700 font-medium placeholder:text-slate-400"
              />

              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white p-2.5 rounded-xl transition-all shadow-lg shadow-blue-100 shrink-0 active:scale-95 disabled:scale-100"
              >
                {isLoading ? (
                  <Loader2 className="animate-spin" size={18} />
                ) : (
                  <Send size={18} />
                )}
              </button>
            </div>

            <p className="text-[9px] text-slate-400 text-center mt-2 font-bold uppercase tracking-tighter opacity-50 group-focus-within:opacity-100 transition-opacity">
              Shift + Enter for new line • Enter to send
            </p>
          </div>
        </div>
      )}

      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`p-4 rounded-full shadow-2xl transition-all duration-500 hover:scale-110 active:scale-90 flex items-center justify-center group ${
          isOpen
            ? "bg-slate-900 rotate-[360deg] shadow-slate-200"
            : "bg-blue-600 hover:bg-blue-700 shadow-blue-300"
        }`}
      >
        {isOpen ? (
          <X
            className="text-white animate-in fade-in zoom-in duration-300"
            size={28}
          />
        ) : (
          <div className="relative">
            <Bot className="text-white" size={28} />
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 border-2 border-blue-600 rounded-full animate-ping"></div>
          </div>
        )}
      </button>
    </div>
  );
}
