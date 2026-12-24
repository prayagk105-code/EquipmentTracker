import { useRef, useState } from 'react';
import { Activity, Boxes, Check, ChevronDown, LoaderCircle, Pencil, Plus, Search, Trash2, Wrench } from 'lucide-react';
import EquipmentDialog from '../components/EquipmentDialog.jsx';

const statuses = ['Available', 'In use', 'Maintenance'];
const statusClasses = {
  Available: 'available',
  'In use': 'in-use',
  Maintenance: 'maintenance',
};
const summaryIcons = {
  '': Boxes,
  Available: Check,
  'In use': Activity,
  Maintenance: Wrench,
};

export default function Dashboard({
  items, loading, error, refresh, save, live, user, logout, notice,
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [dialog, setDialog] = useState(null);
  const addButton = useRef(null);
  const query = search.trim().toLowerCase();
  const idQuery = query.replace(/^#/, '');
  const hasFilters = Boolean(query || filter);
  const counts = { Available: 0, 'In use': 0, Maintenance: 0 };

  for (const item of items) counts[item.status]++;

  const matchingItems = items.filter(item => {
    if (filter && item.status !== filter) return false;
    return !query || item.name.toLowerCase().includes(query)
      || item.type.toLowerCase().includes(query) || (idQuery !== '' && String(item.id).includes(idQuery));
  });

  function clearFilters() {
    setSearch('');
    setFilter('');
  }

  async function saveAndClose(values) {
    await save(dialog.action, dialog.item, values);
    setDialog(null);
  }

  let inventory;
  if (loading) {
    inventory = <p className="list-state" role="status"><LoaderCircle className="spinner" size={19} /> Loading equipment...</p>;
  } else if (error) {
    inventory = (
      <div className="list-state">
        <p role="alert">{error}</p>
        <button className="button secondary" type="button" onClick={refresh}>Try again</button>
      </div>
    );
  } else if (matchingItems.length === 0) {
    inventory = (
      <div className="list-state">
        <h2>{hasFilters ? 'No matching equipment' : 'No equipment yet'}</h2>
        {hasFilters ? (
          <button className="button secondary" type="button" onClick={clearFilters}>Clear filters</button>
        ) : (
          <p>Use Add equipment to create your first record.</p>
        )}
      </div>
    );
  } else {
    inventory = (
      <table className="equipment-table" aria-label="Equipment inventory" role="table">
        <thead>
          <tr>
            <th scope="col" className="id-heading">Asset ID</th>
            <th scope="col">Equipment name</th>
            <th scope="col">Type</th>
            <th scope="col">Status</th>
            <th scope="col" className="actions-heading">Actions</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {matchingItems.map(item => (
            <tr key={item.id} role="row">
              <td className="equipment-id" role="cell">#{item.id}</td>
              <td className="equipment-name" role="cell">
                <strong>{item.name}</strong>
              </td>
              <td className="equipment-type" role="cell">{item.type}</td>
              <td className="equipment-status" role="cell">
                <span className={'status-pill ' + statusClasses[item.status]}>{item.status}</span>
              </td>
              <td className="row-actions" role="cell">
                <button className="icon-button" type="button" aria-label={'Edit ' + item.name} title="Edit"
                  onClick={() => setDialog({ action: 'edit', item })}>
                  <Pencil size={17} aria-hidden="true" />
                </button>
                <button className="icon-button delete-button" type="button" aria-label={'Delete ' + item.name}
                  title="Delete" onClick={() => setDialog({ action: 'delete', item })}>
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  const itemCount = matchingItems.length === 1 ? '1 item' : matchingItems.length + ' items';

  return (
    <>
      <a className="skip-link" href="#inventory">Skip to inventory</a>
      <header className="app-header">
        <div className="header-content">
          <div className="header-title">
            <span className="app-name">Equipment Tracker</span>
            <span className={'live ' + (live === 'Live' ? 'connected' : '')} role="status">{live}</span>
          </div>
          <div className="account">
            <span className="account-name" title={user.userName}>{user.userName}</span>
            <button className="button sign-out" type="button" onClick={logout}>Sign out</button>
          </div>
        </div>
      </header>
      <main id="inventory" className="workspace" tabIndex={-1}>
        <div className="page-heading">
          <h1>Equipment inventory</h1>
          <button ref={addButton} className="button primary" type="button" onClick={() => setDialog({ action: 'add' })}>
            <Plus size={18} aria-hidden="true" /> Add equipment
          </button>
        </div>

        <section className="stats" aria-label="Equipment statistics">
          {['', ...statuses].map(status => {
            const Icon = summaryIcons[status];
            return (
              <button key={status} type="button" className={status ? 'stat ' + statusClasses[status] : 'stat'}
                aria-pressed={filter === status} onClick={() => setFilter(status)}>
                <span className="stat-label">{status || 'Total equipment'}</span>
                <span className="stat-number">{loading || error ? '–' : counts[status] ?? items.length}</span>
                <span className="stat-icon"><Icon size={17} aria-hidden="true" /></span>
              </button>
            );
          })}
        </section>

        <section className="inventory-panel" aria-label="Equipment records">
          <div className="inventory-toolbar">
            <div className="filters">
              <label className="search-control">
                <Search size={17} aria-hidden="true" />
                <input type="search" aria-label="Search equipment" placeholder="Search by name, type, or ID"
                  value={search} onChange={event => setSearch(event.target.value)} />
              </label>
              <label className="status-filter">
                <select aria-label="Filter by status" value={filter} onChange={event => setFilter(event.target.value)}>
                  <option value="">All statuses</option>
                  {statuses.map(status => <option key={status}>{status}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </label>
            </div>
            {!loading && !error && (
              <p className="item-count" role="status">
                {matchingItems.length === items.length ? itemCount : matchingItems.length + ' of ' + items.length + ' items'}
              </p>
            )}
          </div>
          {inventory}
        </section>
      </main>

      {dialog && (
        <EquipmentDialog {...dialog} statuses={statuses} fallbackFocus={addButton}
          onClose={() => setDialog(null)} onSubmit={saveAndClose} />
      )}
      <div className="notice-region" aria-live="polite">
        {notice && <p className={'notice ' + notice.type}>{notice.message}</p>}
      </div>
    </>
  );
}
