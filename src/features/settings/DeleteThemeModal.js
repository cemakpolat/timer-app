import React from 'react';
import { Trash2 } from 'lucide-react';
import { Button, Modal } from '../../components/ui';
import '../../styles/ff-settings.css';

export default function DeleteThemeModal({ settings }) {
  const { setShowDeleteThemeModal, themeToDelete, setThemeToDelete, deleteTheme } = settings;
  const close = () => setShowDeleteThemeModal(false);

  return (
    <Modal
      onClose={close}
      role="alertdialog"
      titleId="delete-theme-title"
      title="Delete Theme?"
      icon={<Trash2 size={20} strokeWidth={1.75} aria-hidden="true" />}
      tone="danger"
      size="sm"
      className="ff-settings-dialog"
      footer={(
        <>
          <Button
            variant="secondary"
            onClick={() => {
              setShowDeleteThemeModal(false);
              setThemeToDelete(null);
            }}
          >
            Cancel
          </Button>
          <Button variant="danger" onClick={() => deleteTheme(themeToDelete)}>
            Delete Theme
          </Button>
        </>
      )}
    >
      <p className="ff-muted" style={{ margin: 0, lineHeight: 1.5 }}>
        Are you sure you want to delete <strong style={{ color: 'var(--ff-text)' }}>&quot;{themeToDelete?.name}&quot;</strong>? This action cannot be undone.
      </p>
    </Modal>
  );
}
