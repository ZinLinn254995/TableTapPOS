import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker for PWA installability and offline support.
// In dev, vite-plugin-pwa's registerSW is a no-op because devOptions.enabled is false
// (to avoid Vite 8 SendBeforeConnectError), so register the HMR-free /sw.js directly.
if (import.meta.env.DEV) {
  if ('serviceWorker' in navigator) {
    const registerDevSW = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Ignore registration errors in restricted browser contexts
      });
    };
    if (document.readyState === 'complete') {
      registerDevSW();
    } else {
      window.addEventListener('load', registerDevSW, { once: true });
    }
  }
} else {
  registerSW({
    immediate: true,
  });
}

createRoot(document.getElementById('root')!).render(<App />);
