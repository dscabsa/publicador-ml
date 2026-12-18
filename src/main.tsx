import { SplashScreen } from '@capacitor/splash-screen';
import { createRoot } from 'react-dom/client';
import App from './App';

// La pantalla nativa (logo fijo) cede de inmediato a la animada de index.html, que tiene el mismo fondo.
SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => undefined);

createRoot(document.getElementById('root')!).render(<App />);

// Retira la animación cuando la app ya se dibujó y la animación tuvo tiempo de lucirse (mínimo 1.9 s).
const MINIMO = 1900;
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    const el = document.getElementById('arranque');
    if (!el) return;
    setTimeout(() => {
      el.classList.add('salir');
      setTimeout(() => el.remove(), 500);
    }, Math.max(0, MINIMO - performance.now()));
  }),
);
