import React, { Suspense, lazy, useCallback } from 'react';
import { LayoutTemplate, Plus } from 'lucide-react';
import LazyLoadingFallback from '../../components/LazyLoadingFallback';
import { Button, Modal } from '../../components/ui';

const RoomTemplateSelector = lazy(() => import('../../components/panels/RoomTemplateSelector'));

export default function RoomTemplateSelectorModal({ theme, rooms }) {
  const { setShowTemplateSelector, handleSelectTemplate, selectedTemplate, handleCreateRoomFromTemplate } = rooms;
  const close = useCallback(() => setShowTemplateSelector(false), [setShowTemplateSelector]);

  return (
    <Modal
      onClose={close}
      title="Create a New Room"
      subtitle="Choose a template or create a custom room"
      icon={<LayoutTemplate size={22} strokeWidth={1.75} />}
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={close}>Create Custom Room</Button>
          {selectedTemplate && (
            <Button onClick={handleCreateRoomFromTemplate} icon={<Plus size={17} strokeWidth={1.75} aria-hidden="true" />}>
              Create Room from {selectedTemplate.name}
            </Button>
          )}
        </>
      }
    >
      <Suspense fallback={<LazyLoadingFallback theme={theme} />}>
        <RoomTemplateSelector
          onSelectTemplate={handleSelectTemplate}
          selectedTemplateId={selectedTemplate?.id}
        />
      </Suspense>
    </Modal>
  );
}
