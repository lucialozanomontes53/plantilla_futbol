import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.unionsantacoloma.partidos',
  appName: 'Unión Partidos',
  webDir: 'dist/partidos-union/browser',
  backgroundColor: '#0f172a',
  plugins: {
    SystemBars: { insetsHandling: 'css', style: 'DARK' },
  },
};

export default config;
