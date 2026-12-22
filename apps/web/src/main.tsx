import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from '@tanstack/react-router';
import { router } from './router';
import { initializeAppearance } from './appearance';
import { ToastProvider } from './toasts';

initializeAppearance();
ReactDOM.createRoot(document.getElementById('app')!).render(
  <StrictMode><ToastProvider><RouterProvider router={router} /></ToastProvider></StrictMode>,
);
