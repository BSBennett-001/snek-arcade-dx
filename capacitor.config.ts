import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.bsbennett.snekarcadedx',
  appName: 'Snek Arcade DX',
  webDir: 'dist',
  ios: {
    contentInset: 'never',
    backgroundColor: '#070b14',
    scrollEnabled: false,
    preferredContentMode: 'mobile',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1400,
      launchAutoHide: true,
      backgroundColor: '#070b14',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#070b14',
    },
  },
};

export default config;
