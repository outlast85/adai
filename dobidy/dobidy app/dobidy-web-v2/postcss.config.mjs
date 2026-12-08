const config = {
  plugins: {
    "@tailwindcss/postcss": {
      // Always run Lightning CSS optimization to downlevel oklch/@layer/@property
      // for older mobile browsers (converts oklch to rgb, polyfills @layer, etc.)
      optimize: { minify: false },
    },
  },
};

export default config;
