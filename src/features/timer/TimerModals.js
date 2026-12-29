import React from 'react';
import { Link2, Trash2 } from 'lucide-react';
import { Button, Modal } from '../../components/ui';

export function ShareLinkModal({ shareLink, onClose }) {
  return (
    <Modal
      onClose={onClose}
      title="Link Copied!"
      subtitle="Share this link to open the same timer anywhere."
      icon={<Link2 size={22} strokeWidth={1.75} />}
      tone="success"
      size="sm"
      hideClose
      footer={<Button block onClick={onClose}>Close</Button>}
    >
      <div className="ff-card ff-card--inset" style={{ wordBreak: 'break-all', fontSize: 'var(--ff-text-sm, 13px)', userSelect: 'all' }}>
        {shareLink}
      </div>
    </Modal>
  );
}

export function DeleteTimerModal({ timerName, onClose, onConfirm }) {
  return (
    <Modal
      onClose={onClose}
      title={`Delete "${timerName}"?`}
      subtitle="This can't be undone."
      icon={<Trash2 size={22} strokeWidth={1.75} />}
      tone="danger"
      size="sm"
      hideClose
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="danger" onClick={onConfirm}>Delete</Button>
        </>
      }
    />
  );
}
