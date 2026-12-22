import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Inside Human Atlas the viewer follows the theme of the page around it.
try {
  const host = window.parent.document;
  const follow = () => {
    document.documentElement.dataset.theme = host.body.dataset.theme ?? '';
  };
  follow();
  host.addEventListener('atlas-theme', follow);
  window.addEventListener('pagehide', () => host.removeEventListener('atlas-theme', follow));
} catch {
  // A viewer opened on another site keeps the light theme.
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
