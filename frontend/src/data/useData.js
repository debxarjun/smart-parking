import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';

export function useData(endpointList, optionalEndpointList = []) {
  const { auth } = useAuth();
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [optionalErrors, setOptionalErrors] = useState({});

  const fetchItems = async () => {
    setLoading(true);
    try {
      setError(null);
      const headers = {};
      if (auth?.token) headers['Authorization'] = `Bearer ${auth.token}`;

      const optionalEndpoints = new Set(optionalEndpointList);
      const endpoints = [...new Set([...endpointList, ...optionalEndpointList])];
      const responses = await Promise.all(
        endpoints.map(async (endpoint) => {
          try {
            const res = await fetch(`/api/${endpoint}?t=${Date.now()}`, { headers });
            if (!res || typeof res.ok !== 'boolean') {
              throw new Error('did not return a valid response');
            }
            const json = await res.json().catch(() => null);
            if (!res.ok) {
              throw new Error(json?.error || `returned HTTP ${res.status || 'unknown'}`);
            }
            return { endpoint, data: json };
          } catch (err) {
            return { endpoint, error: err?.message || 'request failed' };
          }
        })
      );

      const requiredFailure = responses.find(
        (result) => result.error && !optionalEndpoints.has(result.endpoint)
      );
      if (requiredFailure) {
        throw new Error(`API Endpoint /api/${requiredFailure.endpoint} ${requiredFailure.error}`);
      }

      const results = {};
      const failures = {};
      for (const result of responses) {
        if (result.error) failures[result.endpoint] = result.error;
        else results[result.endpoint] = result.data;
      }
      setData(results);
      setOptionalErrors(failures);
    } catch (err) {
      console.error('Error fetching data:', err);
      setError(err?.message || 'Unable to load parking data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshData = () => {
    fetchItems();
  };

  return { ...data, loading, error, optionalErrors, refreshData };
}
