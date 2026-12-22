"use client";

import { useEffect, useRef, useState } from "react";
import {
  ApiError,
  askChatbot,
  type ChatbotAnswer,
  type ChatbotMessage,
  type ChatbotRole,
  type ChatbotSource,
} from "@/app/lib/api-client";
import { useSession } from "@/app/lib/auth-client";

/*
 * Floating hybrid blood donation chatbot (FAQ knowledge base + AI).
 * - Open/close via the bubble button (bottom-right, above the navbar z-index).
 * - Responsive: full-width sheet on mobile, fixed panel on desktop.
 * - Every answer is labelled: Verified FAQ / AI answer / FAQ tips only.
 * - Suggested follow-up questions are tappable; starters are role-aware.
 * - All calls go through the backend /api/v1/chatbot route; no keys here.
 */

const MAX_MESSAGE_LENGTH = 2000;

interface DisplayMessage {
  role: "user" | "assistant";
  content: string;
  source?: ChatbotSource;
  suggestions?: string[];
}

/** Starter chips per signed-in role — all phrasings hit verified FAQ entries. */
function startersFor(role: ChatbotRole | undefined): string[] {
  switch (role) {
    case "admin":
      return [
        "How do I manage users?",
        "How do I update a request status?",
        "Where can I see platform statistics?",
        "How can I support the funding page?",
      ];
    case "volunteer":
      return [
        "How do I update a request status?",
        "How do I filter donation requests?",
        "How do I check my request status?",
        "Who can donate blood?",
      ];
    case "donor":
      return [
        "How do I create a request?",
        "How do I check my request status?",
        "How should I prepare?",
        "How often can I donate?",
      ];
    default:
      return [
        "Who can donate blood?",
        "How should I prepare?",
        "What happens during donation?",
        "How do I care for myself after?",
      ];
  }
}

const SOURCE_BADGES: Record<ChatbotSource, { label: string; className: string }> = {
  faq: {
    label: "Verified FAQ",
    className: "bg-emerald-100 text-emerald-800",
  },
  ai: {
    label: "AI answer",
    className: "bg-amber-100 text-amber-800",
  },
  fallback: {
    label: "FAQ tips only",
    className: "bg-zinc-200 text-zinc-700",
  },
};

function ChatIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m22 2-7 20-4-9-9-4Z" />
      <path d="M22 2 11 13" />
    </svg>
  );
}

function BotIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 8V4H8" />
      <rect width="16" height="12" x="4" y="8" rx="2" />
      <path d="M2 14h2" />
      <path d="M20 14h2" />
      <path d="M15 13v2" />
      <path d="M9 13v2" />
    </svg>
  );
}

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Role only tailors which guidance is offered; the API re-checks everything.
  const { data: session } = useSession();
  const rawRoles =
    session?.user?.role?.split(",").map((part) => part.trim().toLowerCase()) ??
    [];
  const role = (["admin", "volunteer", "donor"] as const).find((candidate) =>
    rawRoles.includes(candidate),
  );

  const starters = startersFor(role);

  // Keep the newest message visible.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isLoading, isOpen]);

  // Focus the input when the panel opens.
  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (trimmed === "" || isLoading) {
      if (trimmed === "") {
        setError("Please type a question before sending.");
      }
      return;
    }

    setError(null);
    setInput("");
    setIsLoading(true);

    const userMessage: DisplayMessage = { role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMessage]);

    // History sent to the API excludes the message being sent.
    const history: ChatbotMessage[] = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    try {
      const answer: ChatbotAnswer = await askChatbot(trimmed, history, role);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: answer.answer,
          source: answer.source,
          suggestions: answer.suggestions,
        },
      ]);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Something went wrong. Please try again.";
      setError(message);
      // Roll back the unanswered user message so history stays consistent.
      setMessages((prev) =>
        prev.length > 0 && prev[prev.length - 1].role === "user"
          ? prev.slice(0, -1)
          : prev,
      );
      setInput(trimmed);
    } finally {
      setIsLoading(false);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send(input);
    }
  }

  const lastAssistantIndex = messages.reduce(
    (last, message, index) => (message.role === "assistant" ? index : last),
    -1,
  );

  return (
    <>
      {/* Floating open button */}
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close blood donation chatbot" : "Open blood donation chatbot"}
        aria-expanded={isOpen}
        className="fixed bottom-5 right-5 z-[60] flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white shadow-lg transition-transform hover:scale-105 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2"
      >
        {isOpen ? <CloseIcon /> : <ChatIcon />}
      </button>

      {/* Chat panel */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Blood donation chatbot"
          className="fixed inset-x-4 bottom-24 z-[60] flex max-h-[70vh] flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl sm:inset-x-auto sm:right-5 sm:w-[24rem]"
        >
          {/* Header */}
          <div className="flex items-center gap-2 bg-red-600 px-4 py-3 text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
              <BotIcon />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight">
                Blood Donation Assistant
              </p>
              <p className="text-xs leading-tight text-red-100">
                Verified FAQs first, AI as backup
              </p>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
          >
            {messages.length === 0 && !isLoading && (
              <div className="space-y-3">
                <div className="rounded-2xl rounded-bl-sm bg-zinc-100 px-3 py-2 text-sm text-zinc-700">
                  Hi! Ask me about donor eligibility, preparation, the donation
                  process, aftercare, request status or funding. Verified FAQ
                  answers come first; I use AI when I don&apos;t have one.
                  {role && (
                    <>
                      {" "}
                      I see you&apos;re signed in as a{" "}
                      <strong>{role}</strong> — I&apos;ll include tips for your
                      role too.
                    </>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {starters.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => void send(starter)}
                      className="rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100"
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex ${
                  message.role === "user" ? "justify-end" : "flex-col items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                    message.role === "user"
                      ? "rounded-br-sm bg-red-600 text-white"
                      : "rounded-bl-sm bg-zinc-100 text-zinc-800"
                  }`}
                >
                  {message.role === "assistant" && message.source && (
                    <span
                      className={`mb-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        SOURCE_BADGES[message.source].className
                      }`}
                    >
                      {SOURCE_BADGES[message.source].label}
                    </span>
                  )}
                  {message.content}
                </div>

                {/* Tappable follow-up questions under the latest answer */}
                {message.role === "assistant" &&
                  index === lastAssistantIndex &&
                  !isLoading &&
                  (message.suggestions?.length ?? 0) > 0 && (
                    <div className="mt-2 flex max-w-full flex-wrap gap-1.5">
                      {message.suggestions?.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => void send(suggestion)}
                          className="rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-700 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div
                  className="rounded-2xl rounded-bl-sm bg-zinc-100 px-4 py-3"
                  aria-label="Assistant is typing"
                >
                  <span className="flex gap-1">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:0ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:150ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:300ms]" />
                  </span>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </div>
            )}
          </div>

          {/* Input */}
          <div className="border-t border-zinc-200 bg-white px-3 py-3">
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(event) => {
                  setInput(event.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={handleKeyDown}
                maxLength={MAX_MESSAGE_LENGTH}
                rows={1}
                placeholder="Ask a blood donation question…"
                aria-label="Your question"
                className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border border-zinc-300 px-3 py-2 text-sm focus:border-red-400 focus:outline-none focus:ring-1 focus:ring-red-400"
              />
              <button
                type="button"
                onClick={() => void send(input)}
                disabled={isLoading}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <SendIcon />
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] leading-snug text-zinc-500">
              For personal medical concerns, please consult a healthcare
              professional.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
