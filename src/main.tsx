import { SplashScreen } from '@capacitor/splash-screen';
import { createRoot } from 'react-dom/client';
import App from './App';

createRoot(document.getElementById('root')!).render(<App />);

// Quita la pantalla del logo cuando la app ya se dibujó (dos cuadros después del primer render).
requestAnimationFrame(() => requestAnimationFrame(() => SplashScreen.hide({ fadeOutDuration: 300 }).catch(() => undefined)));
