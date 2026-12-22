import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import { RideDemoPage } from './pages/RideDemoPage';
import './index.css';

// EXTREME CACHE BUSTER: Forcefully unregister any lingering PWA Service Workers
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(function(registrations) {
    for (let registration of registrations) {
      registration.unregister();
      console.log('Orphaned Service Worker successfully unregistered!');
    }
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {window.location.pathname.replace(/\/$/,'')==='/ride-demo'? <RideDemoPage/> : <App />}
  </React.StrictMode>,
)
