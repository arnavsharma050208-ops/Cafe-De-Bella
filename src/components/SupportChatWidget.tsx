import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  Mail,
  MessageCircle,
  Phone,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type { CafeSiteSettings } from '../types/cafeSettings';
import type { AppPage } from '../utils/navigation';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface SupportChatWidgetProps {
  siteSettings: CafeSiteSettings;
  onNavigate: (page: AppPage, blogSlug?: string) => void;
  suppressed?: boolean;
}

const STARTER_PROMPTS = [
  'Hours & location',
  'Vegan & chicken options',
  'How do I pay?',
  'Track an order',
];

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: "Hi! I'm Bella, Cafe de Bella's support assistant. Ask me about our menu, vegan or chicken options, hours, table reservations, payment methods, or share your order code (like CDB-1042) to check its status.",
};

const ROUTE_LINK_MAP: Record<string, { page: AppPage; label: string }> = {
  '/menu': { page: 'menu', label: 'Menu' },
  '/reserve': { page: 'reserve', label: 'Reserve a Table' },
  '/compare': { page: 'compare', label: 'Compare Drinks' },
  '/contact': { page: 'contact', label: 'Contact' },
  '/story': { page: 'story', label: 'Our Story' },
  '/blog': { page: 'blog', label: 'Journal' },
};

function renderInlineWithLinks(
  line: string,
  onNavigate: (page: AppPage, blogSlug?: string) => void,
  onCloseAfterNav?: () => void
) {
  const tokenRegex =
    /(admin@cafedebella\.com|\+91\s?9773816054|\/(?:menu|reserve|compare|contact|story|blog)\b|\*\*[^*]+\*\*)/g;
  const parts = line.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part === 'admin@cafedebella.com') {
      return (
        <a
          key={idx}
          href="mailto:admin@cafedebella.com"
          className="font-medium text-[#B80C0C] underline underline-offset-2"
        >
          {part}
        </a>
      );
    }
    if (/^\+91\s?9773816054$/.test(part)) {
      return (
        <a
          key={idx}
          href="tel:+919773816054"
          className="font-mono-tabular font-medium text-[#B80C0C] underline underline-offset-2"
        >
          {part}
        </a>
      );
    }
    const route = ROUTE_LINK_MAP[part];
    if (route) {
      return (
        <a
          key={idx}
          href={part}
          onClick={(e) => {
            e.preventDefault();
            onNavigate(route.page);
            onCloseAfterNav?.();
          }}
          className="font-medium text-[#4C2F24] underline decoration-[#BD8A55] underline-offset-2 hover:text-[#B80C0C]"
        >
          {part}
        </a>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-zinc-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedMessageText({
  text,
  isUser,
  onNavigate,
}: {
  text: string;
  isUser: boolean;
  onNavigate: (page: AppPage, blogSlug?: string) => void;
}) {
  if (isUser) {
    return <p className="whitespace-pre-wrap break-words">{text}</p>;
  }

  const lines = text.split('\n');
  const blocks: Array<{ kind: 'p'; text: string } | { kind: 'ul'; items: string[] }> = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      const last = blocks[blocks.length - 1];
      if (last && last.kind === 'ul') {
        last.items.push(bulletMatch[1]);
      } else {
        blocks.push({ kind: 'ul', items: [bulletMatch[1]] });
      }
    } else {
      blocks.push({ kind: 'p', text: trimmed });
    }
  }

  return (
    <div className="space-y-1.5 break-words">
      {blocks.map((block, i) =>
        block.kind === 'ul' ? (
          <ul key={i} className="list-disc space-y-1 pl-4">
            {block.items.map((item, j) => (
              <li key={j}>{renderInlineWithLinks(item, onNavigate)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{renderInlineWithLinks(block.text, onNavigate)}</p>
        )
      )}
    </div>
  );
}

export function SupportChatWidget({
  siteSettings,
  onNavigate,
  suppressed = false,
}: SupportChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  if (suppressed) return null;

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    setErrorBanner(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const apiMessages = nextHistory
        .filter((m) => m.id !== 'welcome')
        .slice(-12)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/support-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: apiMessages }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Live AI chat requires the Node.js server backend. You can reach us at admin@cafedebella.com or +91 9773816054.'
        );
      }

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(
          data.error ||
            'Unable to reach the assistant right now. Please contact admin@cafedebella.com.'
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply!,
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to reach the assistant right now. Please try again.';
      setErrorBanner(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const handleReset = () => {
    setMessages([WELCOME_MESSAGE]);
    setErrorBanner(null);
    setInput('');
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {isOpen && (
        <section
          role="dialog"
          aria-label="Cafe de Bella customer support chat"
          className="flex h-[510px] max-h-[calc(100vh-6rem)] w-[calc(100vw-2.5rem)] max-w-[380px] flex-col overflow-hidden rounded-2xl border border-[#4C2F24]/15 bg-[#F7F1E8] shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 bg-[#4C2F24] px-4 py-3.5 text-[#F7F1E8]">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#BD8A55]/25 text-[#F7F1E8]">
                <Sparkles className="h-4 w-4 text-[#BD8A55]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold leading-tight truncate">
                  Bella · Support Chat
                </p>
                <p className="text-[11px] text-[#E8D9C8]/85 truncate">
                  {siteSettings.cafeName} Assistant
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                title="Start new conversation"
                aria-label="Start new conversation"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#E8D9C8] hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close support chat"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#E8D9C8] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Quick Contact Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#4C2F24]/10 bg-[#EFE6D8] px-4 py-2 text-[11px] text-[#4C2F24]/80">
            <a
              href={`mailto:${siteSettings.email}`}
              className="inline-flex items-center gap-1 hover:text-[#B80C0C]"
            >
              <Mail className="h-3 w-3" aria-hidden="true" />
              <span>{siteSettings.email}</span>
            </a>
            <a
              href={`tel:${siteSettings.phone.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-1 font-mono-tabular hover:text-[#B80C0C]"
            >
              <Phone className="h-3 w-3" aria-hidden="true" />
              <span>{siteSettings.phone}</span>
            </a>
          </div>

          {/* Message List */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'rounded-br-sm bg-[#4C2F24] text-[#F7F1E8]'
                      : 'rounded-bl-sm border border-[#4C2F24]/10 bg-white text-zinc-800 shadow-2xs'
                  }`}
                >
                  <FormattedMessageText
                    text={msg.text}
                    isUser={msg.role === 'user'}
                    onNavigate={onNavigate}
                  />
                </div>
              </div>
            ))}

            {messages.length === 1 && !loading && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-lg border border-[#4C2F24]/15 bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#4C2F24] transition-colors hover:border-[#BD8A55] hover:bg-[#EFE6D8]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-sm border border-[#4C2F24]/10 bg-white px-3.5 py-2.5 text-xs text-zinc-500">
                  Bella is typing...
                </div>
              </div>
            )}

            {errorBanner && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-red-900"
              >
                <p>{errorBanner}</p>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-[#4C2F24]/10 bg-white px-3 py-2.5"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={600}
              placeholder="Ask about menu, hours, or CDB-1042..."
              aria-label="Message customer support"
              className="flex-1 rounded-lg border border-[#4C2F24]/15 bg-[#F7F1E8]/60 px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-500 focus:border-[#BD8A55] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#B80C0C] text-white transition-colors hover:bg-[#940909] disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {/* Floating Launcher */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close customer support chat' : 'Open customer support chat'}
        className="inline-flex items-center gap-2 rounded-full bg-[#4C2F24] px-4 py-3 text-sm font-medium text-[#F7F1E8] shadow-lg transition-transform hover:scale-[1.03] hover:bg-[#3A231A] whitespace-nowrap"
      >
        {isOpen ? (
          <>
            <X className="h-4 w-4 text-[#BD8A55]" aria-hidden="true" />
            <span>Close</span>
          </>
        ) : (
          <>
            <MessageCircle className="h-4 w-4 text-[#BD8A55]" aria-hidden="true" />
            <span>Ask Bella</span>
          </>
        )}
      </button>
    </div>
  );
}
