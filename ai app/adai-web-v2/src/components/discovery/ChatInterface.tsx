'use client';

import { useState, useRef, useEffect } from 'react';
import { useWizardStore } from '@/store/wizard-store';
import { useOrchestrator } from '@/hooks/useOrchestrator';
import { MessageBubble } from './MessageBubble';
import { StructuredPrompts } from './StructuredPrompts';

export function ChatInterface() {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { chatHistory, isStreaming, streamingContent } = useWizardStore();
  const { sendMessage } = useOrchestrator();

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, streamingContent]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedInput = input.trim();
    if (!trimmedInput || isStreaming) return;

    setInput('');
    await sendMessage(trimmedInput);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  // Handle structured prompt selection - send directly without form submission
  const handleQuickSelect = async (choice: string) => {
    if (isStreaming) return;
    setInput('');
    await sendMessage(choice);
  };

  // Get the last assistant message for structured prompts
  // When chat is empty, use the initial goal question to show goal buttons
  const lastAssistantMessage = chatHistory.length === 0
    ? "What's your marketing goal for this video ad?"
    : [...chatHistory].reverse().find((m) => m.role === 'assistant')?.content;

  return (
    <div className="flex flex-col h-[350px] sm:h-[450px] md:h-[500px]">
      {/* Messages area */}
      <div
        className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2"
        role="log"
        aria-live="polite"
        aria-label="Chat messages"
      >
        {/* Initial Abil greeting with goal question if no history */}
        {chatHistory.length === 0 && !isStreaming && (
          <div className="flex justify-start">
            <div className="max-w-[80%] rounded-2xl rounded-bl-md px-4 py-3 bg-white/10 text-white">
              <p className="text-sm whitespace-pre-wrap leading-relaxed">
                Hi! I&apos;m Abil, your Creative Strategist. Let&apos;s create a powerful video ad together.
              </p>
              <p className="text-sm whitespace-pre-wrap leading-relaxed mt-2">
                What&apos;s your marketing goal for this video ad?
              </p>
            </div>
          </div>
        )}

        {/* Chat history */}
        {chatHistory.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}

        {/* Streaming message */}
        {isStreaming && streamingContent && (
          <div className="flex justify-start">
            <div className="max-w-[80%] rounded-2xl rounded-bl-md px-4 py-3 bg-white/10 text-white">
              <p className="text-sm whitespace-pre-wrap leading-relaxed">{streamingContent}</p>
              <span className="inline-block w-2 h-4 bg-pink-500 animate-pulse ml-1" />
            </div>
          </div>
        )}

        {/* Loading indicator */}
        {isStreaming && !streamingContent && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-bl-md px-4 py-3 bg-white/10">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-pink-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-pink-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-pink-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <form onSubmit={handleSubmit} className="border-t border-white/10 pt-4">
        {/* Quick-select buttons above input */}
        <StructuredPrompts
          lastMessage={lastAssistantMessage}
          onSelect={handleQuickSelect}
          isLoading={isStreaming}
        />

        <div className="flex gap-3">
          <textarea
            ref={inputRef}
            id="chat-message-input"
            name="message"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Tell me about your brand..."
            disabled={isStreaming}
            rows={1}
            aria-label="Message input"
            aria-describedby="chat-input-hint"
            className="flex-1 px-4 py-3 border border-white/20 bg-white/10 text-white placeholder-gray-500 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <span id="chat-input-hint" className="sr-only">Press Enter to send, Shift+Enter for new line</span>
          <button
            type="submit"
            disabled={!input.trim() || isStreaming}
            aria-label="Send message"
            aria-busy={isStreaming}
            className={`
              px-4 py-3 rounded-xl font-medium transition-all focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a]
              ${!input.trim() || isStreaming
                ? 'bg-white/10 text-gray-500 cursor-not-allowed'
                : 'bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white hover:from-pink-600 hover:to-fuchsia-600 shadow-sm'
              }
            `}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>
      </form>
    </div>
  );
}
