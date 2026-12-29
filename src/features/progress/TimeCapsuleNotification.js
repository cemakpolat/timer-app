import React from 'react';
import { MailOpen, Quote } from 'lucide-react';
import { Button, Modal } from '../../components/ui';

export default function TimeCapsuleNotification({ capsule, onClose }) {
  const daysAgo = Math.floor((Date.now() - capsule.createdAt) / (1000 * 60 * 60 * 24));

  return (
    <Modal
      onClose={onClose}
      title="Time Capsule Opened!"
      subtitle={`A message from your past self, ${daysAgo} days ago:`}
      icon={<MailOpen size={22} strokeWidth={1.75} />}
      tone="success"
      size="sm"
      hideClose
      footer={<Button block onClick={onClose} data-autofocus>Close</Button>}
    >
      <blockquote className="ff-callout ff-callout--plain" style={{ margin: 0, fontStyle: 'italic', fontSize: 'var(--ff-text-md, 16px)' }}>
        <Quote size={18} strokeWidth={1.75} aria-hidden="true" style={{ color: 'var(--ff-accent)' }} />
        <p style={{ margin: 0, overflowWrap: 'anywhere' }}>"{capsule.message}"</p>
      </blockquote>
    </Modal>
  );
}
