import AdaptiveQuiz from "./AdaptiveQuiz";
import { useEffect, useRef, useState } from "react";
import AnswerText from "./AnswerText";
import { Bot, GraduationCap, MessageCircle, Send, X } from "lucide-react";
import { useLocation } from "react-router-dom";
import { apiFetch } from "../lib/api";

type Source = {
  id: string;
  title?: string;
  url: string;
  publishedAt?: string;
};

type Message = {
  role: "user" | "assistant";
  text: string;
  sources?: Source[];
  notice?: string;
};

type Mode = "assistant" | "teacher";

const PROMPTS: Record<Mode, string[]> = {
  assistant: [
    "How is my portfolio performing?",
    "Which of my stocks carries the most risk?",
    "Why did TCS move today?",
    "How is the market doing today?",
  ],
  teacher: [
    "Explain P/E ratio",
    "What is diversification?",
    "Teach me about market capitalisation",
    "Give me a finance quiz",
  ],
};

function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("assistant");
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [provider,setProvider]=useState("data");
  useEffect(()=>{if(isOpen)apiFetch("/api/ai/status").then(r=>r.json()).then(d=>setProvider(d.provider||"data")).catch(()=>{});},[isOpen]);
  // Small piece of conversation state returned by the server (e.g. which quiz question is pending).
  const [chatState, setChatState] = useState<Record<string, unknown> | null>(null);
  const messageEndRef = useRef<HTMLDivElement>(null);
  const { pathname, key } = useLocation();

  // Close the assistant when you move to another page (the conversation is kept).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsOpen(false);
  }, [pathname, key]);

  // Lets other pages (e.g. Home's "Ask FinPilot") open the global assistant.
  useEffect(() => {
    const open = () => setIsOpen(true);
    window.addEventListener("finpilot:open-chat", open);
    return () => window.removeEventListener("finpilot:open-chat", open);
  }, []);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, isOpen]);

  const sendQuestion = async (override?: string) => {
    const text = (override ?? question).trim();
    if (!text || loading) return;

    // Short history only: the server also trims it, and shorter context avoids repeated answers.
    const history = messages.slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((current) => [...current, { role: "user", text }]);
    setQuestion("");
    setLoading(true);

    try {
      const response = await apiFetch("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({ question: text, history, mode, state: chatState }),
        signal:AbortSignal.timeout(120000),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.error || "FinPilot couldn't answer. Please try again."
        );
      }

      setChatState(data.meta && typeof data.meta === "object" ? data.meta : null);

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: data.answer || "I couldn't generate a response. Please try again.",
          sources: Array.isArray(data.sources) ? data.sources : [],
          notice: data.notice,
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text:
            error instanceof Error
              ? error.message
              : "Unable to connect to FinPilot AI.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    setChatState(null);
    setMessages([]); // each mode starts a fresh conversation so contexts never bleed together
  };

  return (
    <div className="fixed bottom-20 right-4 z-[100] md:bottom-5 md:right-5">
      {isOpen && (
        <section className="mb-3 flex h-[min(580px,80vh)] w-[min(410px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          <div className="bg-indigo-600 px-4 py-3 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot size={20} />
                <div>
                  <h2 className="text-sm font-semibold">Ask FinPilot</h2>
                  <p className="text-[11px] text-indigo-100">
                    {provider==="data"?"Data mode · no API key needed":provider==="groq"?"Groq · optional hosted AI":"Gemini · optional hosted AI"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close FinPilot AI"
                className="rounded-lg p-1 hover:bg-indigo-500"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 rounded-lg bg-indigo-700/60 p-0.5 text-xs font-semibold">
              <button
                type="button"
                disabled={loading} onClick={() => switchMode("assistant")}
                className={`rounded-md py-1.5 ${mode === "assistant" ? "bg-white text-indigo-700" : "text-indigo-100"}`}
              >
                Assistant
              </button>
              <button
                type="button"
                disabled={loading} onClick={() => switchMode("teacher")}
                className={`flex items-center justify-center gap-1 rounded-md py-1.5 ${mode === "teacher" ? "bg-white text-indigo-700" : "text-indigo-100"}`}
              >
                <GraduationCap size={13} /> Teacher Mode
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3 dark:bg-slate-950">
            {mode === "teacher" && <AdaptiveQuiz/>}
            {messages.length === 0 && (
              <div className="flex h-full min-h-48 items-center justify-center text-center">
                <div>
                  <Bot size={32} className="mx-auto mb-3 text-indigo-500" />
                  <p className="text-sm font-semibold text-slate-800 dark:text-white">
                    {mode === "teacher"
                      ? "What would you like to learn today?"
                      : "What would you like to know?"}
                  </p>
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    {PROMPTS[mode].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendQuestion(prompt)}
                        className="rounded-full border border-indigo-200 px-3 py-2 text-xs text-indigo-600 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[88%] min-w-0 whitespace-pre-wrap rounded-2xl p-3 text-sm leading-6 [overflow-wrap:anywhere] ${
                  message.role === "user"
                    ? "ml-auto rounded-br-sm bg-indigo-600 text-white"
                    : "mr-auto rounded-bl-sm bg-white text-slate-800 shadow-sm dark:bg-slate-800 dark:text-slate-100"
                }`}
              >
                {message.role === "assistant"
                  ? <AnswerText text={message.text} sources={message.sources} onOption={index===messages.length-1&&!loading&&chatState?.quiz?sendQuestion:undefined}/>
                  : message.text}

                {message.sources && message.sources.length > 0 && (
                  <div className="mt-2 border-t border-slate-200 pt-2 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <p className="mb-1 font-semibold">Sources</p>
                    <ul className="space-y-0.5">
                      {message.sources.filter(s => /^https:\/\//i.test(s.url)).map((s) => (
                        <li key={s.id}>
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-indigo-500 hover:underline"
                          >
                            [{s.id.slice(1)}] {s.title || s.url}
                          </a>
                          {s.publishedAt && (
                            <span>
                              {" "}
                              · {new Date(s.publishedAt).toLocaleDateString()}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {message.notice && (
                  <p className="mt-2 text-[11px] italic text-amber-600 dark:text-amber-400">
                    {message.notice}
                  </p>
                )}
              </div>
            ))}

            {loading && (
              <div className="mr-auto rounded-2xl bg-white p-3 text-xs text-slate-500 shadow-sm dark:bg-slate-800 dark:text-slate-300">
                FinPilot is checking your data...
              </div>
            )}
            <div ref={messageEndRef} />
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void sendQuestion();
            }}
            className="flex gap-2 border-t border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
          >
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={
                mode === "teacher"
                  ? "Ask FinPilot to teach you..."
                  : "Ask about your portfolio or any stock..."
              }
              aria-label="Message FinPilot AI"
              maxLength={2000}
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              aria-label="Send question"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send size={16} />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close FinPilot AI" : "Open FinPilot AI"}
        className="fab-pulse ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-xl transition hover:scale-110"
      >
        {isOpen ? <X size={23} /> : <MessageCircle size={24} />}
      </button>
    </div>
  );
}

export default Chatbot;
