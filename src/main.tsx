import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/bankerbres.css';
import './styles/responsive.css';

const root = document.getElementById('root');
if (root === null) throw new Error('Root-Element fehlt.');

createRoot(root).render(<App />);
