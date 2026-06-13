import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// #region agent log
window.addEventListener('error', (event) => {
  fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'ebd537'},body:JSON.stringify({sessionId:'ebd537',location:'main.jsx:window.error',message:'Uncaught error',data:{err:event?.message,stack:event?.error?.stack?.slice(0,500)},timestamp:Date.now(),hypothesisId:'H3',runId:'pre-fix'})}).catch(()=>{});
});
window.addEventListener('unhandledrejection', (event) => {
  fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'ebd537'},body:JSON.stringify({sessionId:'ebd537',location:'main.jsx:unhandledrejection',message:'Unhandled rejection',data:{err:String(event?.reason)},timestamp:Date.now(),hypothesisId:'H3',runId:'pre-fix'})}).catch(()=>{});
});
// #endregion

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
