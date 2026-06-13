import { useEffect } from 'react';
import { AppProvider } from './context/AppContext.jsx';
import IdeaScreen from './screens/IdeaScreen.jsx';
import StudioScreen from './screens/StudioScreen.jsx';
import TriNetXGuideScreen from './screens/TriNetXGuideScreen.jsx';
import ProviderModelTile from './components/layout/ProviderModelTile.jsx';
import { useApp, useAutopilotCallbacksRef } from './context/AppContext.jsx';
import { useAutopilot } from './hooks/useAutopilot.js';

// ---------------------------------------------------------------------------
// AutopilotFab — fixed bottom-left FAB; shows Run when idle, Pause when active
// ---------------------------------------------------------------------------

function AutopilotFab() {
  const { state, dispatch } = useApp();
  const autopilotCallbacksRef = useAutopilotCallbacksRef();
  const autopilot = useAutopilot();
  const { active, paused, phase } = state.autopilot;

  function handleStart() {
    const { onExtract, onValidate } = autopilotCallbacksRef.current || {};
    if (!onExtract || !onValidate) {
      console.warn('[AutopilotFab] IdeaScreen callbacks not registered yet');
      return;
    }
    autopilot.start({
      onExtract,
      onValidate,
      onConfirm: () => {},
      onGrade: () => {}
    });
  }

  function handlePause() {
    dispatch({ type: 'SET_AUTOPILOT', payload: { paused: true } });
  }

  function handleResume() {
    dispatch({ type: 'SET_AUTOPILOT', payload: { paused: false } });
  }

  // Idle — show Run Autopilot
  if (!active) {
    return (
      <button
        className="autopilot-pause-fab"
        onClick={handleStart}
        title="Automatically run all workflow steps end-to-end"
      >
        <i className="ti ti-player-play" aria-hidden="true" />
        <span>Run Autopilot</span>
      </button>
    );
  }

  const phaseLabel = {
    'idea':            'Extract PICO',
    'idea-validate':   'Validate PICO',
    'studio-prepare':  'Preparing Project Intelligence…',
    'studio-intel':    'Filling Project Intelligence…',
    'studio-generate': 'Confirm & Generate',
    'studio-grade':    'Grading',
    'studio-loop':     'Next iteration…'
  }[phase] || 'Running';

  // Paused
  if (paused) {
    return (
      <div className="autopilot-pause-fab autopilot-pause-fab--paused">
        <i className="ti ti-player-pause" aria-hidden="true" />
        <span>Autopilot paused</span>
        <button className="autopilot-resume-btn" onClick={handleResume}>
          <i className="ti ti-player-play" aria-hidden="true" />
          Resume
        </button>
      </div>
    );
  }

  // Running
  return (
    <button className="autopilot-pause-fab" onClick={handlePause} title="Pause autopilot after current operation">
      <span className="autopilot-fab-pulse" aria-hidden="true" />
      <i className="ti ti-player-pause" aria-hidden="true" />
      <span className="autopilot-fab-label">{phaseLabel}</span>
      <span className="autopilot-fab-action">Pause</span>
    </button>
  );
}

function AppShell() {
  const { state } = useApp();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [state.currentScreen]);

  // #region agent log
  if (import.meta.env.VITE_DEBUG_AGENT === 'true') {
    fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'ebd537'},body:JSON.stringify({sessionId:'ebd537',location:'App.jsx:AppShell',message:'Screen state',data:{currentScreen:state.currentScreen,scrollY:window.scrollY,activeClass:state.currentScreen==='studio'?'studio':'other'},timestamp:Date.now(),hypothesisId:'H1-H3-H6',runId:'post-fix'})}).catch(()=>{});
  }
  // #endregion

  return (
    <>
      <div className="app-shell">
        <div className="app-screens">
          <div
            className={`app-screen ${state.currentScreen === 'idea' ? 'app-screen--active' : ''}`}
            aria-hidden={state.currentScreen !== 'idea'}
          >
            <IdeaScreen />
          </div>
          <div
            className={`app-screen ${state.currentScreen === 'studio' ? 'app-screen--active' : ''}`}
            aria-hidden={state.currentScreen !== 'studio'}
          >
            <StudioScreen />
          </div>
          <div
            className={`app-screen ${state.currentScreen === 'trinetx' ? 'app-screen--active' : ''}`}
            aria-hidden={state.currentScreen !== 'trinetx'}
          >
            <TriNetXGuideScreen />
          </div>
        </div>
      </div>
      <ProviderModelTile />
      <AutopilotFab />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
