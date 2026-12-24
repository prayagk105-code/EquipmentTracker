import { useCallback, useEffect, useRef, useState } from 'react';
import InventoryPage from './pages/InventoryPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import { authApi } from './services/api.js';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const channel = useRef(null);

  const endSession = useCallback(() => {
    setUser(null);
    setSessionError('');
  }, []);

  const checkSession = useCallback(async (signal) => {
    setChecking(true);
    setSessionError('');
    try {
      const session = await authApi.session(signal);
      if (!signal?.aborted) setUser(session);
    } catch (error) {
      if (signal?.aborted) return;
      setUser(null);
      if (error.status !== 401) setSessionError(error.message);
    } finally {
      if (!signal?.aborted) setChecking(false);
    }
  }, []);

  useEffect(() => {
    const pending = new AbortController();
    checkSession(pending.signal);
    const sessionChannel = new BroadcastChannel('equipment-session');
    channel.current = sessionChannel;
    sessionChannel.onmessage = event => {
      if (event.data === 'signed-out') endSession();
    };
    return () => {
      pending.abort();
      sessionChannel.close();
      channel.current = null;
    };
  }, [checkSession, endSession]);

  async function login(credentials) {
    setUser(await authApi.login(credentials));
  }

  async function logout() {
    try {
      await authApi.logout();
    } catch (error) {
      if (error.status !== 401) throw error;
    }
    endSession();
    channel.current?.postMessage('signed-out');
  }

  if (user) return <InventoryPage user={user} logout={logout} onUnauthorized={endSession} />;

  return (
    <LoginPage
      onLogin={login}
      checking={checking}
      sessionError={sessionError}
      retrySession={() => checkSession()}
    />
  );
}
