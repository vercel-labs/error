const browser = {
  clean: true,
  deps: {
    alwaysBundle: [/.*/],
  },
  format: ['iife'],
  logLevel: 'error',
  platform: 'browser',
  target: 'es2022',
};

export default [
  { ...browser, entry: ['browser.ts'], outDir: 'browser-bundle' },
  {
    ...browser,
    entry: ['browser-formatter-free.ts'],
    outDir: 'browser-formatter-free-bundle',
  },
];
