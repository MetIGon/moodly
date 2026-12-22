import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { registerServiceWorker } from './lib/push';
import './index.css';

const swForced = import.meta.env.VITE_ENABLE_SW === '1';
if (import.meta.env.PROD || swForced) {
  // В продакшене (и по флагу в dev) подключаем Service Worker для офлайна и Web Push
  if (document.readyState === 'complete') {
    void registerServiceWorker();
  } else {
    window.addEventListener('load', () => void registerServiceWorker(), { once: true });
  }
}

const container = document.getElementById('root');
if (!container) throw new Error('Не найден корневой элемент #root');

// Приложение может раздаваться из подпути (например, GitHub Pages: /moodly/).
// Vite кладёт сюда base из vite.config.ts всегда с завершающим слэшем.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

createRoot(container).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>
);
