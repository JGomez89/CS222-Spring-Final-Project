import { useCallback, useEffect, useState } from 'react';
import {
  getLlmStatus,
  setLlmModel,
  connectLlm,
  disconnectLlm,
  testLlmConnection
} from '../utils/api.js';

export function useLlmStatus() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setStatus(await getLlmStatus());
    } catch (err) {
      setError(err.message || 'Could not load AI status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const setModel = useCallback(
    async (model) => {
      if (!model || model === status?.model) return;
      setBusy(true);
      setError('');
      try {
        const data = await setLlmModel(model);
        setStatus(data);
        if (!status?.configuredInEnv) return;
        const tested = await testLlmConnection();
        setStatus(tested);
        if (!tested.testOk && tested.lastError) {
          setError(tested.lastError);
        }
      } catch (err) {
        setError(err.message || 'Failed to change model');
      } finally {
        setBusy(false);
      }
    },
    [status?.model, status?.configuredInEnv]
  );

  const connect = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const data = await connectLlm();
      setStatus(data);
      const tested = await testLlmConnection();
      setStatus(tested);
      if (!tested.testOk && tested.lastError) {
        setError(tested.lastError);
      }
    } catch (err) {
      setError(err.message || 'Failed to connect');
    } finally {
      setBusy(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      setStatus(await disconnectLlm());
    } catch (err) {
      setError(err.message || 'Failed to disconnect');
    } finally {
      setBusy(false);
    }
  }, []);

  return {
    status,
    loading,
    busy,
    error,
    refresh,
    setModel,
    connect,
    disconnect
  };
}
