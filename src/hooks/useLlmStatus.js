import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../utils/api.js';

export function useLlmStatus() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiClient.getLlmStatus();
      setStatus(data);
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
        const data = await apiClient.setLlmModel(model);
        setStatus(data);
      } catch (err) {
        setError(err.message || 'Failed to change model');
      } finally {
        setBusy(false);
      }
    },
    [status?.model]
  );

  const connect = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const data = await apiClient.connectLlm();
      setStatus(data);
      const tested = await apiClient.testLlmConnection();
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
      const data = await apiClient.disconnectLlm();
      setStatus(data);
    } catch (err) {
      setError(err.message || 'Failed to disconnect');
    } finally {
      setBusy(false);
    }
  }, []);

  const testConnection = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const data = await apiClient.testLlmConnection();
      setStatus(data);
      if (!data.testOk && data.lastError) {
        setError(data.lastError);
      }
    } catch (err) {
      setError(err.message || 'Connection test failed');
    } finally {
      setBusy(false);
    }
  }, []);

  return {
    status,
    loading,
    busy,
    error,
    setError,
    refresh,
    setModel,
    connect,
    disconnect,
    testConnection
  };
}
