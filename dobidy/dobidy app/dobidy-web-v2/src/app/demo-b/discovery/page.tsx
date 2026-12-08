'use client';

import { useState } from 'react';

// THEME B: Clean Corporate Enterprise - Discovery/Chat Page
export default function DemoThemeBDiscovery() {
  const [message, setMessage] = useState('');
  const [chatMessages] = useState([
    { role: 'assistant', content: 'Welcome to Dobidy Studio. I\'m here to help create your video advertisement. Let\'s start with some basics about your brand and campaign objectives.' },
    { role: 'user', content: 'We\'re launching a luxury watch brand called Chronos. Our target market is affluent professionals aged 35-55.' },
    { role: 'assistant', content: 'Excellent. Chronos targeting affluent professionals is a clear positioning. What key message or emotion should viewers take away from this ad? And what makes Chronos unique compared to other luxury timepieces?' },
    { role: 'user', content: 'Each watch is hand-assembled by Swiss master craftsmen using premium materials. We want to convey exclusivity and timeless elegance.' },
  ]);

  const briefProgress = [
    { field: 'Brand Name', value: 'Chronos', complete: true },
    { field: 'Product', value: 'Luxury Timepieces', complete: true },
    { field: 'Target Audience', value: 'Affluent Professionals 35-55', complete: true },
    { field: 'Key Differentiator', value: 'Swiss Craftsmanship', complete: true },
    { field: 'Campaign Goal', value: null, complete: false },
    { field: 'Tone & Style', value: null, complete: false },
    { field: 'Platform', value: null, complete: false },
    { field: 'Call to Action', value: null, complete: false },
  ];

  const quickPrompts = [
    'Brand awareness',
    'Product launch',
    'Lead generation',
    'Event promotion',
  ];

  const completedCount = briefProgress.filter(b => b.complete).length;
  const totalCount = briefProgress.length;
  const progressPercent = (completedCount / totalCount) * 100;

  return (
    <div className="min-h-screen bg-slate-50" style={{ fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <style jsx global>{`
        .corp-blue { color: #2563eb; }
        .corp-blue-bg { background: #2563eb; }
      `}</style>

      {/* Top Navigation */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="px-6 py-4 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
              <span className="text-white font-bold">A</span>
            </div>
            <span className="text-lg font-bold text-slate-900">Dobidy <span className="text-blue-600">Studio</span></span>
          </div>

          {/* Center - Step Progress */}
          <div className="hidden md:flex items-center gap-2">
            {[1, 2, 3, 4, 5, 6].map((step) => (
              <div key={step} className="flex items-center">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold
                  ${step === 1 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500'}`}>
                  {step}
                </div>
                {step < 6 && <div className="w-8 h-0.5 bg-slate-200 mx-1" />}
              </div>
            ))}
          </div>

          {/* Right - Project Badge */}
          <div className="flex items-center gap-3">
            <span className="px-3 py-1.5 rounded-md bg-blue-50 text-blue-700 text-sm font-medium">
              Chronos Project
            </span>
            <button className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
              <svg className="w-5 h-5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <div className="flex h-[calc(100vh-65px)]">
        {/* Chat Area */}
        <main className="flex-1 flex flex-col bg-white">
          {/* Chat Header */}
          <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
              <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
            </div>
            <div>
              <h1 className="font-semibold text-slate-900">Discovery Session</h1>
              <p className="text-sm text-slate-500">Step 1 of 6 - Define your creative brief</p>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-auto p-6 space-y-4">
            {chatMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center mr-3 shrink-0">
                    <span className="text-blue-600 text-xs font-semibold">AI</span>
                  </div>
                )}
                <div className={`max-w-xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white rounded-xl rounded-br-sm'
                    : 'bg-slate-100 text-slate-900 rounded-xl rounded-bl-sm'
                }`}>
                  <p className="text-sm leading-relaxed">{msg.content}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Prompts */}
          <div className="px-6 py-3 border-t border-slate-100 bg-slate-50">
            <div className="flex items-center gap-2 overflow-x-auto">
              <span className="text-xs text-slate-500 shrink-0">Suggestions:</span>
              {quickPrompts.map((prompt, idx) => (
                <button
                  key={idx}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 rounded-full bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-600 transition-all whitespace-nowrap"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Input */}
          <div className="px-6 py-4 border-t border-slate-200 bg-white">
            <div className="flex items-end gap-3">
              <button className="p-2.5 rounded-lg hover:bg-slate-100 transition-colors text-slate-400">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                </svg>
              </button>
              <div className="flex-1 relative">
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Type your response..."
                  rows={1}
                  className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm resize-none focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
              <button className="bg-blue-600 text-white px-5 py-3 rounded-xl hover:bg-blue-700 transition-colors flex items-center gap-2 font-medium">
                Send
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
          </div>
        </main>

        {/* Right Sidebar - Brief Progress */}
        <aside className="w-80 border-l border-slate-200 bg-white flex flex-col">
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Creative Brief</h2>
            <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded">
              {completedCount}/{totalCount} complete
            </span>
          </div>

          {/* Progress Bar */}
          <div className="px-5 py-4 border-b border-slate-100">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span>Progress</span>
              <span>{Math.round(progressPercent)}%</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Fields */}
          <div className="flex-1 overflow-auto p-5 space-y-2">
            {briefProgress.map((item, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-lg border transition-all ${
                  item.complete
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0
                    ${item.complete ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                    {item.complete ? (
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-medium ${item.complete ? 'text-emerald-700' : 'text-slate-500'}`}>
                      {item.field}
                    </p>
                    {item.value ? (
                      <p className="text-sm text-slate-900 mt-0.5 truncate">{item.value}</p>
                    ) : (
                      <p className="text-xs text-slate-400 mt-0.5 italic">Waiting for input...</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Action */}
          <div className="p-5 border-t border-slate-200">
            <button
              disabled={completedCount < totalCount}
              className={`w-full py-3 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
                completedCount === totalCount
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
            >
              Continue to Brief Review
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
