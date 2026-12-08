'use client';

import Link from 'next/link';

export default function DemosIndex() {
  const themes = [
    {
      id: 'a',
      name: 'Dark Cinema Premium',
      description: 'Dramatic dark theme with gold accents, glass-morphism effects, and cinematic feel. Perfect for luxury brands and premium products.',
      colors: ['#0a0a0f', '#d4a853', '#22d3ee'],
      features: [
        'Dark mode with depth',
        'Gold gradient accents',
        'Glass-morphism cards',
        'Dramatic shadows & glows',
        'Premium typography',
      ],
      pages: [
        { name: 'Scenario Selection', href: '/demo-a' },
        { name: 'Discovery Chat', href: '/demo-a/discovery' },
        { name: 'Video Generation', href: '/demo-a/video' },
      ],
    },
    {
      id: 'c',
      name: 'Studio Neon',
      description: 'Modern AI tool aesthetic with pink/magenta accents. Inspired by cutting-edge creative tools like Midjourney and Runway.',
      colors: ['#1a1a2e', '#ec4899', '#d946ef'],
      features: [
        'Deep purple-dark background',
        'Pink/Magenta neon accents',
        'Rounded checkbox selections',
        'Model selector sidebar',
        'Modern AI tool aesthetic',
      ],
      pages: [
        { name: 'Scenario Selection', href: '/demo-c' },
        { name: 'Discovery Chat', href: '/demo-c/discovery' },
        { name: 'Video Generation', href: '/demo-c/video' },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
      <div className="max-w-6xl mx-auto px-6 py-16">
        {/* Header */}
        <header className="text-center mb-16">
          <h1 className="text-5xl font-bold text-white mb-4 tracking-tight">
            Dobidy UI Themes
          </h1>
          <p className="text-xl text-slate-400 max-w-2xl mx-auto">
            Two completely different professional designs for your video advertising platform. Click any page to preview.
          </p>
        </header>

        {/* Theme Cards */}
        <div className="grid md:grid-cols-2 gap-8">
          {themes.map((theme) => (
            <div
              key={theme.id}
              className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl overflow-hidden hover:border-white/20 transition-all"
            >
              {/* Color Bar */}
              <div className="h-2 flex">
                {theme.colors.map((color, i) => (
                  <div key={i} className="flex-1" style={{ background: color }} />
                ))}
              </div>

              <div className="p-8">
                {/* Theme Name */}
                <div className="flex items-center gap-3 mb-4">
                  <span className="w-10 h-10 rounded-xl flex items-center justify-center text-xl font-bold" style={{
                    background: theme.id === 'a' ? 'linear-gradient(135deg, #d4a853, #f59e0b)' : '#2563eb',
                    color: theme.id === 'a' ? '#000' : '#fff'
                  }}>
                    {theme.id.toUpperCase()}
                  </span>
                  <h2 className="text-2xl font-bold text-white">{theme.name}</h2>
                </div>

                {/* Description */}
                <p className="text-slate-400 mb-6 leading-relaxed">
                  {theme.description}
                </p>

                {/* Features */}
                <div className="mb-8">
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Key Features</h3>
                  <ul className="space-y-2">
                    {theme.features.map((feature, i) => (
                      <li key={i} className="flex items-center gap-2 text-slate-300 text-sm">
                        <span className="w-1.5 h-1.5 rounded-full" style={{
                          background: theme.id === 'a' ? '#d4a853' : '#3b82f6'
                        }} />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Page Links */}
                <div>
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Demo Pages</h3>
                  <div className="space-y-2">
                    {theme.pages.map((page) => (
                      <Link
                        key={page.href}
                        href={page.href}
                        className="flex items-center justify-between px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/10 transition-all group"
                      >
                        <span className="text-white font-medium">{page.name}</span>
                        <svg className="w-5 h-5 text-slate-500 group-hover:text-white group-hover:translate-x-1 transition-all" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <footer className="text-center mt-16">
          <p className="text-slate-500 text-sm">
            Choose a theme and I'll implement it across your entire application
          </p>
          <Link href="/step/1" className="inline-flex items-center gap-2 mt-4 text-slate-400 hover:text-white transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to current app
          </Link>
        </footer>
      </div>
    </div>
  );
}
