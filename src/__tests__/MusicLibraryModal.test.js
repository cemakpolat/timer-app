import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import MusicLibraryModal from '../components/MusicLibraryModal';

vi.mock('../services/remoteMediaLibraryService', () => ({
  previewRemoteMediaSource: vi.fn(),
}));

const theme = {
  card: '#111827',
  text: '#f9fafb',
  accent: '#22c55e',
  borderRadius: 12,
};

test('embeds remote source configuration inside the music library modal', () => {
  render(
    <MusicLibraryModal
      theme={theme}
      getTextOpacity={(_theme, opacity = 1) => `rgba(255, 255, 255, ${opacity})`}
      onClose={vi.fn()}
      customMusicFiles={[]}
      sources={[]}
      sourceStatuses={[]}
      availableAssets={[]}
      selectedQueue={[]}
      onUploadCustomMusic={vi.fn()}
      onAddRemoteSource={vi.fn()}
      onAddLocalSource={vi.fn()}
      onRefreshSources={vi.fn()}
      onRemoveSource={vi.fn()}
      onAddSelection={vi.fn()}
      onRemoveSelection={vi.fn()}
      onMoveSelection={vi.fn()}
      getSelectionStatus={vi.fn(() => 'ready')}
      supportsLocalFolders
    />
  );

  fireEvent.click(screen.getByRole('button', { name: /connections/i }));
  fireEvent.click(screen.getByRole('button', { name: /add remote/i }));

  expect(screen.getByRole('combobox')).toBeInTheDocument();
  expect(screen.getByText('Remote Music Source')).toBeInTheDocument();
  expect(screen.getByText('Connect source')).toBeInTheDocument();
});