'use client';

import { useEffect, useRef } from 'react';
import type { Message as MessageType } from '@/lib/types';
import { Message, StreamingMessage } from './Message';

interface MessageListProps {
  messages: MessageType[];
  streamingContent: string;
}

export function MessageList({ messages, streamingContent }: MessageListProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-2">
      {messages.length === 0 && !streamingContent && (
        <div className="flex items-center justify-center h-full text-gray-400">
          <p>Start a conversation to create your video ad</p>
        </div>
      )}

      {messages.map((message) => (
        <Message key={message.id} message={message} />
      ))}

      {streamingContent && <StreamingMessage content={streamingContent} />}

      <div ref={messagesEndRef} />
    </div>
  );
}
