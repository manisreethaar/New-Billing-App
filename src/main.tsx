import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { AppProvider } from './store';
import { seedIfEmpty } from './db';
import './styles.css';

registerSW({ immediate: true });
// ask the browser not to clear our data when storage is low
navigator.storage?.persist?.();

seedIfEmpty().then(() =>
  createRoot(document.getElementById('root')!).render(
    <AppProvider>
      <App />
    </AppProvider>
  )
);
