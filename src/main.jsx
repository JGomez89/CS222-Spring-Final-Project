import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { ProposalProvider } from './context/ProposalContext.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ProposalProvider>
      <App />
    </ProposalProvider>
  </React.StrictMode>
);
