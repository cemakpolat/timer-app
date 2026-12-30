import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { registerSW } from 'virtual:pwa-register';
import logger from './utils/logger';

if (import.meta.env.PROD) {
  registerSW({
    onRegisterError(error) {
      logger.error('Offline support could not be registered', error);
    },
  });
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

