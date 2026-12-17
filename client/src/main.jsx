import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './i18n';
import { AuthProvider } from './context/AuthContext';
import { BulkProvider } from './context/BulkContext';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <BulkProvider>
          <App />
        </BulkProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
