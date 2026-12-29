import React from 'react';
import { TriangleAlert, Trash2 } from 'lucide-react';
import { Button, Modal } from '../../components/ui';
import '../../styles/ff-settings.css';

export default function ClearCacheModal({ onClose, onConfirm }) {
  return (
    <Modal
      onClose={onClose}
      role="alertdialog"
      titleId="clear-cache-title"
      title="Clear All Cache?"
      icon={<TriangleAlert size={20} strokeWidth={1.75} aria-hidden="true" />}
      tone="danger"
      size="sm"
      className="ff-settings-dialog"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="danger" icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />} onClick={onConfirm}>
            Clear Everything
          </Button>
        </>
      )}
    >
      <p className="ff-muted" style={{ margin: 0 }}>
        This action will permanently delete all your data, including:
      </p>
      <ul className="ff-bullet-list">
        <li>All saved timers</li>
        <li>Timer history</li>
        <li>Custom themes</li>
        <li>Achievements and statistics</li>
        <li>All settings</li>
      </ul>
      <div className="ff-callout ff-callout--danger">
        <TriangleAlert size={16} strokeWidth={1.75} aria-hidden="true" />
        <span>The app will reset to its initial state. This action cannot be undone.</span>
      </div>
    </Modal>
  );
}
