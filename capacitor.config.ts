import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'mx.personal.publicadorml',
  appName: 'Publicador ML',
  webDir: 'dist',
  android: {
    // Android 15+ dibuja la app bajo la barra de estado (edge-to-edge); sin esto la barra
    // superior queda tapada y sus botones no reciben los toques.
    adjustMarginsForEdgeToEdge: 'auto',
  },
  plugins: {
    // fetch() pasa por la capa nativa: la API de Mercado Libre responde 403/405 al preflight
    // (OPTIONS) del navegador, así que desde el WebView las llamadas no pasarían.
    CapacitorHttp: { enabled: true },
    // Pantalla de arranque con el logo: se queda hasta que la app terminó de dibujarse (main.tsx la oculta),
    // con un tope de 3 s por si algo falla.
    SplashScreen: {
      launchAutoHide: false,
      launchShowDuration: 3000,
      backgroundColor: '#0B1119',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
  },
};

export default config;
