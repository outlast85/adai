'use client';

import { useState } from 'react';

// THEME C: Studio Neon - Discovery/Chat Page
export default function DemoThemeCDiscovery() {
  const [message, setMessage] = useState('');
  const [chatMessages] = useState([
    { role: 'assistant', content: 'Welcome to Studio. I\'m here to help create your perfect video ad. Tell me about your brand and what you want to achieve.' },
    { role: 'user', content: 'We\'re launching a luxury watch brand called Chronos. We want to target affluent professionals aged 35-55 who value craftsmanship.' },
    { role: 'assistant', content: 'Great choice! Chronos sounds sophisticated. What makes your watches unique? Is there a particular heritage or design philosophy that sets you apart?' },
    { role: 'user', content: 'Each watch is hand-assembled by master craftsmen in Switzerland, using sapphire crystal and titanium. We blend traditional watchmaking with modern minimalist design.' },
  ]);

  const briefProgress = [
    { field: 'Brand Name', value: 'Chronos', complete: true },
    { field: 'Product', value: 'Luxury Timepieces', complete: true },
    { field: 'Target Audience', value: 'Affluent Prof. 35-55', complete: true },
    { field: 'Key Differentiator', value: 'Swiss Craftsmanship', complete: true },
    { field: 'Campaign Goal', value: null, complete: false },
    { field: 'Tone & Style', value: null, complete: false },
    { field: 'Platform', value: null, complete: false },
    { field: 'Call to Action', value: null, complete: false },
  ];

  const completedCount = briefProgress.filter(b => b.complete).length;
  const totalCount = briefProgress.length;
  const progressPercent = (completedCount / totalCount) * 100;

  return (
    <div className="min-h-screen flex" style={{
      background: 'linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 50%, #16162a 100%)',
      fontFamily: "'Inter', system-ui, sans-serif",
      color: '#ffffff'
    }}>
      <style jsx global>{`
        .neon-gradient { background: linear-gradient(135deg, #ec4899 0%, #d946ef 100%); }
        .card-neon {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .message-user {
          background: linear-gradient(135deg, #ec4899 0%, #d946ef 100%);
        }
        .message-assistant {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .input-neon {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.1);
        }
        .input-neon:focus {
          border-color: #ec4899;
          box-shadow: 0 0 0 3px rgba(236, 72, 153, 0.15);
        }
        .neon-scrollbar::-webkit-scrollbar { width: 6px; }
        .neon-scrollbar::-webkit-scrollbar-track { background: #1a1a2e; }
        .neon-scrollbar::-webkit-scrollbar-thumb { background: #4b5563; border-radius: 3px; }
        .progress-bar-neon {
          background: linear-gradient(90deg, #ec4899 0%, #d946ef 100%);
        }
      `}</style>

      {/* Left Sidebar - Brief Progress */}
      <aside className="w-80 border-r border-white/10 flex flex-col" style={{ background: '#12121f' }}>
        {/* Logo */}
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl neon-gradient flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Studio</h1>
              <p className="text-xs text-gray-500">AI Video Generation</p>
            </div>
          </div>
        </div>

        {/* Progress Section */}
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Creative Brief</p>
            <span className="text-xs font-medium text-pink-400">{completedCount}/{totalCount}</span>
          </div>
          <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
            <div
              className="h-full progress-bar-neon rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Brief Fields */}
        <div className="flex-1 p-5 overflow-auto neon-scrollbar space-y-2">
          {briefProgress.map((item, idx) => (
            <div
              key={idx}
              className={`p-3 rounded-xl transition-all ${
                item.complete ? 'card-neon' : 'bg-gray-900/30'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5
                  ${item.complete ? 'neon-gradient' : 'bg-gray-800'}`}>
                  {item.complete ? (
                    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-gray-600" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-medium ${item.complete ? 'text-gray-400' : 'text-gray-600'}`}>
                    {item.field}
                  </p>
                  {item.value ? (
                    <p className="text-sm text-white mt-0.5 truncate">{item.value}</p>
                  ) : (
                    <p className="text-xs text-gray-600 mt-0.5 italic">Waiting...</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Step Info */}
        <div className="p-5 border-t border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl border-2 border-pink-500 flex items-center justify-center">
              <span className="text-pink-500 font-semibold">1</span>
            </div>
            <div>
              <p className="text-white font-medium text-sm">Discovery</p>
              <p className="text-gray-500 text-xs">Step 1 of 6</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col">
        {/* Header */}
        <header className="px-8 py-5 border-b border-white/10 flex items-center justify-between" style={{ background: 'rgba(18, 18, 31, 0.8)' }}>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-500/20 to-purple-500/20 flex items-center justify-center">
              <svg className="w-6 h-6 text-pink-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white">Discovery Session</h1>
              <p className="text-sm text-gray-400">Chat with AI to define your creative brief</p>
            </div>
          </div>
          <span className="px-3 py-1.5 text-xs font-medium rounded-full bg-green-500/10 text-green-400 border border-green-500/20 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            Active
          </span>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-auto p-8 space-y-5 neon-scrollbar">
          {chatMessages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-xl neon-gradient flex items-center justify-center mr-3 shrink-0">
                  <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
              )}
              <div className={`max-w-xl px-5 py-4 ${
                msg.role === 'user'
                  ? 'message-user text-white rounded-2xl rounded-br-md'
                  : 'message-assistant text-white rounded-2xl rounded-bl-md'
              }`}>
                <p className="text-sm leading-relaxed">{msg.content}</p>
              </div>
            </div>
          ))}

          {/* Typing Indicator */}
          <div className="flex justify-start">
            <div className="w-8 h-8 rounded-xl neon-gradient flex items-center justify-center mr-3 shrink-0">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div className="message-assistant px-5 py-4 rounded-2xl rounded-bl-md">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-pink-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 rounded-full bg-pink-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 rounded-full bg-pink-500 animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        </div>

        {/* Quick Prompts */}
        <div className="px-8 py-4 border-t border-white/10" style={{ background: 'rgba(18, 18, 31, 0.6)' }}>
          <div className="flex items-center gap-2 overflow-x-auto">
            <span className="text-xs text-gray-500 shrink-0">Quick:</span>
            {['Brand awareness', 'Product launch', 'Seasonal promotion', 'Retargeting'].map((prompt, idx) => (
              <button
                key={idx}
                className="px-4 py-2 text-xs text-gray-300 rounded-full border border-white/10 hover:border-pink-500/50 hover:text-pink-400 transition-all whitespace-nowrap"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        {/* Input Area */}
        <div className="px-8 py-5 border-t border-white/10" style={{ background: 'rgba(18, 18, 31, 0.9)' }}>
          <div className="flex items-end gap-4">
            <button className="p-3 rounded-xl bg-white/5 text-gray-400 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
              </svg>
            </button>
            <div className="flex-1 relative">
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell me about your campaign goals..."
                rows={2}
                className="w-full input-neon rounded-xl px-5 py-4 text-white text-sm resize-none focus:outline-none"
              />
            </div>
            <button className="neon-gradient text-white font-semibold px-6 py-4 rounded-xl hover:shadow-lg hover:shadow-pink-500/20 transition-all flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
              Send
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
