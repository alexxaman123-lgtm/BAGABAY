import {createRoot} from 'react-dom/client';
import { protectStorefront } from './utils/storefrontProtection';
import App from './App.tsx';
import './index.css';
import './gallery/gallery.css';

if (!/^\/admin(?:\/|$)/i.test(location.pathname)) protectStorefront();

createRoot(document.getElementById('root')!).render(<App />);
