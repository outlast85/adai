'use client';

import { useState } from 'react';

// THEME A: Dark Cinema Premium - Discovery/Chat Page
export default function DemoThemeADiscovery() {
  const [message, setMessage] = useState('');
  const [chatMessages] = useState([
    { role: 'assistant', content: 'Welcome to Dobidy Studio. I\'m here to help craft your perfect video advertisement. Tell me about your brand and what you\'re looking to achieve.' },
    { role: 'user', content: 'We\'re launching a luxury watch brand called Chronos. We want to target affluent professionals aged 35-55 who value craftsmanship and exclusivity.' },
    { role: 'assistant', content: 'Chronos sounds like a compelling brand with a clear vision. Luxury timepieces for discerning professionals is a well-defined market. What makes Chronos unique? Is there a particular heritage, craftsmanship technique, or design philosophy that sets you apart?' },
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

  const quickPrompts = [
    'Brand awareness campaign',
    'Product launch',
    'Seasonal promotion',
    'Retargeting existing customers',
  ];

  const completedCount = briefProgress.filter(b => b.complete).length;
  const totalCount = briefProgress.length;
  const progressPercent = (completedCount / totalCount) * 100;

  return (
    <div className="min-h-screen" style={{
      background: 'linear-gradient(135deg, #0a0a0f 0%, #12121a 50%, #0a0a0f 100%)',
      fontFamily: "'Inter', system-ui, sans-serif",
      color: 'white'
    }}>
      <style jsx global>{`
        .gold-gradient { background: linear-gradient(135deg, #d4a853 0%, #f59e0b 50%, #d4a853 100%); }
        .gold-text {
          background: linear-gradient(135deg, #d4a853 0%, #f59e0b 50%, #e8c87a 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .glass-card {
          background: rgba(255, 255, 255, 0.03);
          backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .message-user {
          background: linear-gradient(135deg, #d4a853 0%, #f59e0b 100%);
        }
        .message-assistant {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .input-cinema {
          background: rgba(26, 26, 36, 0.8);
          border: 1px solid rgba(255, 255, 255, 0.1);
        }
        .input-cinema:focus {
          border-color: #d4a853;
          box-shadow: 0 0 0 3px rgba(212, 168, 83, 0.15);
        }
        .cinema-scrollbar::-webkit-scrollbar { width: 6px; }
        .cinema-scrollbar::-webkit-scrollbar-track { background: #1a1a24; }
        .cinema-scrollbar::-webkit-scrollbar-thumb { background: #52525b; border-radius: 3px; }
      `}</style>

      <div className="flex h-screen">
        {/* Sidebar */}
        <aside className="w-80 border-r border-white/10 flex flex-col" style={{ background: '#0d0d14' }}>
          {/* Logo */}
          <div className="p-6 border-b border-white/10">
            <h1 className="text-2xl font-bold tracking-tight gold-text">Dobidy</h1>
            <p className="text-xs text-zinc-500 mt-1">Studio Pro</p>
          </div>

          {/* Brief Progress */}
          <div className="flex-1 p-6 overflow-auto cinema-scrollbar">
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-white">Creative Brief</h2>
                <span className="text-xs text-amber-500">{completedCount}/{totalCount}</span>
              </div>
              {/* Progress Bar */}
              <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full gold-gradient rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Field List */}
            <div className="space-y-3">
              {briefProgress.map((item, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl transition-all ${
                    item.complete ? 'glass-card' : 'bg-zinc-900/50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5
                      ${item.complete ? 'gold-gradient' : 'bg-zinc-800'}`}>
                      {item.complete ? (
                        <svg className="w-3 h-3 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-medium ${item.complete ? 'text-zinc-400' : 'text-zinc-600'}`}>
                        {item.field}
                      </p>
                      {item.value && (
                        <p className="text-sm text-white mt-0.5 truncate">{item.value}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Step Indicator */}
          <div className="p-6 border-t border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full border-2 border-amber-500 flex items-center justify-center">
                <span className="text-amber-500 font-semibold">1</span>
              </div>
              <div>
                <p className="text-white font-medium text-sm">Discovery</p>
                <p className="text-zinc-500 text-xs">Step 1 of 6</p>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Chat Area */}
        <main className="flex-1 flex flex-col">
          {/* Header */}
          <header className="px-8 py-5 border-b border-white/10 flex items-center justify-between" style={{ background: 'rgba(12, 12, 18, 0.8)' }}>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500/20 to-amber-600/10 flex items-center justify-center">
                <svg className="w-6 h-6 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <div>
                <h1 className="text-lg font-semibold text-white">Discovery Session</h1>
                <p className="text-sm text-zinc-400">Chat with Abil to define your creative brief</p>
              </div>
            </div>
            <span className="px-3 py-1.5 text-xs font-medium rounded-full bg-green-500/10 text-green-400 border border-green-500/20 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              Connected
            </span>
          </header>

          {/* Messages */}
          <div className="flex-1 overflow-auto p-8 space-y-6 cinema-scrollbar">
            {chatMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-2xl px-5 py-4 ${
                  msg.role === 'user'
                    ? 'message-user text-black rounded-2xl rounded-br-md'
                    : 'message-assistant text-white rounded-2xl rounded-bl-md'
                }`}>
                  <p className="text-sm leading-relaxed">{msg.content}</p>
                </div>
              </div>
            ))}

            {/* Typing Indicator */}
            <div className="flex justify-start">
              <div className="message-assistant px-5 py-4 rounded-2xl rounded-bl-md">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          </div>

          {/* Quick Prompts */}
          <div className="px-8 py-4 border-t border-white/10" style={{ background: 'rgba(12, 12, 18, 0.6)' }}>
            <p className="text-xs text-zinc-500 mb-3">Quick responses:</p>
            <div className="flex flex-wrap gap-2">
              {quickPrompts.map((prompt, idx) => (
                <button
                  key={idx}
                  className="px-4 py-2 text-sm text-zinc-300 rounded-full border border-white/10 hover:border-amber-500/50 hover:text-amber-500 transition-all"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Input Area */}
          <div className="px-8 py-6 border-t border-white/10" style={{ background: 'rgba(12, 12, 18, 0.8)' }}>
            <div className="flex items-end gap-4">
              <div className="flex-1 relative">
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell me about your campaign goals..."
                  rows={2}
                  className="w-full input-cinema rounded-xl px-5 py-4 text-white text-sm resize-none focus:outline-none"
                />
              </div>
              <button className="gold-gradient text-black font-semibold px-6 py-4 rounded-xl hover:shadow-lg hover:shadow-amber-500/20 transition-all flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
                Send
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
