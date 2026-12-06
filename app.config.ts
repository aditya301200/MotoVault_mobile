// app.config.ts
import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const isProd = process.env.EXPO_PUBLIC_APP_ENV === 'production';

  return {
    ...config,
    name: isProd ? 'MotoVault' : 'MotoVault (Test)',
    slug: 'motovault-mobile',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'dark',
    android: {
      package: isProd ? 'com.aditya.motovault' : 'com.aditya.motovault.test',
      versionCode: 1,
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#020617',
      },
  // Inside app.config.ts -> android: { ... }
  permissions: [
    'android.permission.REQUEST_INSTALL_PACKAGES',
  ],
    },
    plugins: [
      '@react-native-google-signin/google-signin',
      'expo-local-authentication',
      'expo-notifications',
    ],
    extra: {
      appEnv: isProd ? 'production' : 'test',
      allowWrites: process.env.EXPO_PUBLIC_ALLOW_WRITES === 'true',
    },
  };
};