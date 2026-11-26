import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles.css';
import App from './App';
import { RouterProvider } from './app/router';
import { JournalProvider } from './app/JournalProvider';
import { ToastProvider } from './components/ui/toast';
import { TooltipProvider } from './components/ui/tooltip';

const root = document.getElementById('root');
if (!root) throw new Error('Root element missing.');

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <ToastProvider>
      <TooltipProvider delayDuration={300}>
        <RouterProvider>
          <JournalProvider>
            <App />
          </JournalProvider>
        </RouterProvider>
      </TooltipProvider>
    </ToastProvider>
  </React.StrictMode>
);
