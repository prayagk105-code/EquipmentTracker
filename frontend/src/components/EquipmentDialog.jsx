import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

const titles = {
  add: 'Add equipment',
  edit: 'Edit equipment',
  delete: 'Delete equipment',
};

const equipmentFields = [
  { name: 'name', label: 'Equipment name', placeholder: 'e.g. Inspection ROV' },
  { name: 'type', label: 'Equipment type', placeholder: 'e.g. Underwater vehicle' },
];

export default function EquipmentDialog({ action, item, statuses, fallbackFocus, onClose, onSubmit }) {
  const dialog = useRef(null);
  const initialFocus = useRef(null);
  const [values, setValues] = useState({
    name: item?.name ?? '',
    type: item?.type ?? '',
    status: item?.status ?? statuses[0],
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const deleting = action === 'delete';
  const submitLabel = deleting ? 'Delete equipment' : 'Save equipment';
  const busyLabel = deleting ? 'Deleting...' : 'Saving...';

  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement;
    const fallback = fallbackFocus.current;
    element.showModal();
    initialFocus.current?.focus();

    return () => {
      element.close();
      if (trigger?.isConnected) trigger.focus();
      else fallback?.focus();
    };
  }, [fallbackFocus]);

  function update(event) {
    const { name, value } = event.target;
    setValues(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: '', form: '' }));
  }

  function cancel(event) {
    event.preventDefault();
    if (!saving) onClose();
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;

    const input = { ...values, name: values.name.trim(), type: values.type.trim() };
    if (!deleting) {
      const validation = {};
      if (!input.name) validation.name = 'Enter an equipment name.';
      if (!input.type) validation.type = 'Enter an equipment type.';

      const firstError = Object.keys(validation)[0];
      if (firstError) {
        setErrors(validation);
        event.currentTarget.elements.namedItem(firstError)?.focus();
        return;
      }
    }

    setErrors({});
    setSaving(true);
    try {
      await onSubmit(input);
    } catch (error) {
      setErrors({ ...error.fields, form: error.message });
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} className="equipment-dialog" aria-labelledby="dialog-title"
      aria-describedby={deleting ? 'delete-description' : undefined} onCancel={cancel}>
      <form onSubmit={submit} noValidate>
        <header className="dialog-header">
          <h2 id="dialog-title">{titles[action]}</h2>
          <button type="button" className="icon-button" disabled={saving} onClick={onClose} aria-label="Close dialog">
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        <div className="dialog-body">
          {deleting ? (
            <p id="delete-description">Delete <strong>{item.name}</strong> from the inventory? This action is permanent.</p>
          ) : (
            <div className="form-fields">
              {equipmentFields.map(({ name, label, placeholder }) => (
                <div key={name} className="field">
                  <label htmlFor={'equipment-' + name}>{label}</label>
                  <input id={'equipment-' + name} name={name} placeholder={placeholder}
                    value={values[name]} onChange={update} disabled={saving} maxLength={120} required
                    ref={name === 'name' ? initialFocus : undefined} aria-invalid={Boolean(errors[name])}
                    aria-describedby={errors[name] ? 'error-' + name : undefined} />
                  {errors[name] && <span id={'error-' + name} className="field-error">{errors[name]}</span>}
                </div>
              ))}
              <div className="field">
                <label htmlFor="equipment-status">Status</label>
                <select id="equipment-status" name="status" value={values.status} onChange={update} disabled={saving}
                  aria-invalid={Boolean(errors.status)} aria-describedby={errors.status ? 'error-status' : undefined}>
                  {statuses.map(status => <option key={status}>{status}</option>)}
                </select>
                {errors.status && <span id="error-status" className="field-error">{errors.status}</span>}
              </div>
            </div>
          )}
          {errors.form && <p className="inline-error" role="alert">{errors.form}</p>}
        </div>
        <footer className="dialog-actions">
          <button type="button" className="button secondary" onClick={onClose} disabled={saving}
            ref={deleting ? initialFocus : undefined}>
            Cancel
          </button>
          <button className={'button ' + (deleting ? 'danger' : 'primary')} disabled={saving}>
            {saving ? busyLabel : submitLabel}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
