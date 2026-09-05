'use client';

import { cn } from '@/lib/utils';
import { Send, X } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

/**
 * The chatbot's mark: the navbar logo's speech bubble with a heartbeat running
 * through it. Sparkles said "generic AI" and nothing about health; this says
 * "talk to us about your health" and reads as a sibling of /logo.svg.
 *
 * Drawn to lucide's conventions (24 grid, 2px stroke, round caps, currentColor)
 * so it sits correctly beside the other icons, and pared back to four vertices
 * so the pulse still reads at the 18px header size.
 */
const PulseBubble = ({ size = 24 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth={2}
    strokeLinecap='round'
    strokeLinejoin='round'
    aria-hidden='true'
  >
    <path d='M7.9 20A9 9 0 1 0 4 16.1L2 22Z' />
    <path d='M7.5 12h2.2l1.2-2.5 1.6 5 1.3-2.5h2.5' />
  </svg>
);

// Seeded into the thread so the panel is never empty, but filtered out of what
// the model sees — it only ever gets the real turns.
const GREETING: ChatMessage = {
  role: 'assistant',
  content:
    "Hi! I'm your AlphaCare helper. Ask me how to start a checkup, what your scores mean, or where to find your feedback.",
};

// Shown as tappable chips until the user asks something of their own.
const SUGGESTIONS = [
  'How do I start a checkup?',
  'What do the scores mean?',
  'Where is my feedback?',
];

/**
 * A floating help widget for quick, minimal guidance on using AlphaCare. Talks
 * to /api/assistant, which runs the same Gemini-with-Groq-fallback path as the
 * rest of the app. Conversation is ephemeral — it lives only in this component.
 */
const HelpChatbot = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep the newest message in view as the thread grows.
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, loading]);

  // Focus the input when the panel opens; close it on Escape.
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();

    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || loading) return;

    const next: ChatMessage[] = [...messages, { role: 'user', content }];
    setMessages(next);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Drop the seeded greeting; the model gets the real turns only.
        body: JSON.stringify({
          messages: next.filter((message) => message !== GREETING),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        reply?: string;
        error?: string;
      };

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            response.ok && data.success && data.reply
              ? data.reply
              : data.error ?? 'Sorry, something went wrong. Please try again.',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            'I could not reach the server. Check your connection and try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send(input);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void send(input);
    }
  };

  const showSuggestions = messages.length === 1 && !loading;

  return (
    <div className='fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3 print:hidden'>
      {open && (
        <div
          role='dialog'
          aria-label='AlphaCare helper chat'
          className='animate-chatIn flex h-[30rem] max-h-[calc(100vh-6rem)] w-[min(24rem,calc(100vw-2.5rem))] origin-bottom-right flex-col overflow-hidden rounded-2xl border border-light-600/30 bg-dark-100/95 shadow-2xl shadow-black/50 backdrop-blur'
        >
          {/* Header */}
          <div className='flex items-center gap-3 border-b border-light-600/20 bg-dark-200/60 px-4 py-3'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-200 text-dark-100'>
              <PulseBubble size={18} />
            </span>
            <div className='flex-1'>
              <p className='text-sm font-semibold text-light-100'>
                AlphaCare Helper
              </p>
              <p className='text-xs text-light-400'>Here for quick help</p>
            </div>
            <button
              type='button'
              onClick={() => setOpen(false)}
              aria-label='Close chat'
              className='rounded-full p-1.5 text-light-400 transition-colors hover:bg-dark-200 hover:text-primary-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-200'
            >
              <X size={18} />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            aria-live='polite'
            className='flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4'
          >
            {messages.map((message, index) => (
              <div
                key={index}
                className={cn(
                  'flex',
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                )}
              >
                <p
                  className={cn(
                    'animate-fadeIn max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm leading-relaxed',
                    message.role === 'user'
                      ? 'rounded-br-sm bg-primary-200 text-dark-100'
                      : 'rounded-bl-sm bg-dark-200 text-light-100'
                  )}
                >
                  {message.content}
                </p>
              </div>
            ))}

            {loading && (
              <div className='flex justify-start' aria-label='Assistant is typing'>
                <span className='flex items-center gap-1 rounded-2xl rounded-bl-sm bg-dark-200 px-4 py-3'>
                  {[0, 1, 2].map((dot) => (
                    <span
                      key={dot}
                      className='size-1.5 animate-bounce rounded-full bg-light-400'
                      style={{ animationDelay: `${dot * 0.15}s` }}
                    />
                  ))}
                </span>
              </div>
            )}

            {showSuggestions && (
              <div className='mt-1 flex flex-col items-start gap-2'>
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type='button'
                    onClick={() => void send(suggestion)}
                    className='rounded-full border border-primary-200/40 bg-dark-200/50 px-3 py-1.5 text-left text-xs text-primary-200 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-200 hover:bg-dark-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-200'
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={onSubmit}
            className='flex items-center gap-2 border-t border-light-600/20 bg-dark-200/40 p-3'
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder='Ask a question…'
              aria-label='Message the helper'
              className='h-10 flex-1 rounded-full border border-light-600/30 bg-dark-100/70 px-4 text-sm text-light-100 transition-colors placeholder:text-light-400 focus:border-primary-200 focus:outline-none'
            />
            <button
              type='submit'
              disabled={loading || input.trim() === ''}
              aria-label='Send message'
              className='flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-200 text-dark-100 transition-transform duration-200 hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100'
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}

      {/* Launcher */}
      <button
        type='button'
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? 'Close help chat' : 'Open help chat'}
        aria-expanded={open}
        aria-haspopup='dialog'
        className='group relative flex size-14 items-center justify-center rounded-full bg-primary-200 text-dark-100 shadow-lg shadow-primary-200/30 transition-all duration-300 hover:scale-110 hover:shadow-primary-200/50 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-200'
      >
        {/* A quiet pulse invites a first click; it stops once the panel opens. */}
        {!open && (
          <span className='absolute inline-flex size-full animate-ping rounded-full bg-primary-200 opacity-30' />
        )}
        <span className='relative'>
          {open ? <X size={24} /> : <PulseBubble size={26} />}
        </span>
      </button>
    </div>
  );
};

export default HelpChatbot;
