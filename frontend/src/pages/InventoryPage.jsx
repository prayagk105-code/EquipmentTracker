import { useCallback, useEffect, useRef, useState } from 'react';
import { equipmentApi } from '../services/api.js';
import { connectEquipment } from '../services/liveEquipment.js';
import Dashboard from './Dashboard.jsx';

const saveMessages = {
  add: 'Equipment added.',
  edit: 'Equipment updated.',
  delete: 'Equipment deleted.',
};

export default function InventoryPage({ user, logout, onUnauthorized }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);
  const request = useRef(null);
  const [live, setLive] = useState('Connecting');

  const refresh = useCallback(async (showLoading = false) => {
    request.current?.abort();
    const pending = new AbortController();
    request.current = pending;
    if (showLoading) setLoading(true);
    try {
      const equipment = await equipmentApi.list(pending.signal);
      if (pending.signal.aborted) return;
      setItems(equipment);
      setError('');
    } catch (error) {
      if (pending.signal.aborted) return;
      if (error.status === 401) onUnauthorized();
      else setError(error.message);
    } finally {
      if (!pending.signal.aborted) setLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    refresh(true);
    const disconnect = connectEquipment({ onStatus: setLive, onChange: refresh, onUnavailable: refresh });
    return () => {
      disconnect();
      request.current?.abort();
    };
  }, [refresh]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  async function save(action, item, input) {
    try {
      if (action === 'add') await equipmentApi.create(input);
      else if (action === 'edit') await equipmentApi.update(item.id, input);
      else if (action === 'delete') await equipmentApi.remove(item.id);
    } catch (error) {
      if (error.status === 401) onUnauthorized();
      if (error.status === 404) void refresh();
      throw error;
    }

    setNotice({ type: 'success', message: saveMessages[action] });
    await refresh();
  }

  async function signOut() {
    try {
      await logout();
    } catch (error) {
      setNotice({ type: 'error', message: error.message });
    }
  }

  return (
    <Dashboard
      items={items}
      loading={loading}
      error={error}
      refresh={() => refresh(true)}
      save={save}
      notice={notice}
      live={live}
      user={user}
      logout={signOut}
    />
  );
}
