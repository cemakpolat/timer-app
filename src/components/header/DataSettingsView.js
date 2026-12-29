import React from 'react';
import { SettingsBackButton } from './headerShared';
import { useModal } from '../../context/ModalContext';
import DataBackupPanel from '../panels/DataBackupPanel';

const DataSettingsView = ({ theme, getTextOpacity, setSettingsView }) => {
  const modal = useModal();

  return (
    <>
      <div style={{ display: 'flex', gap: 6, marginBottom: 8, alignItems: 'center' }}>
        <SettingsBackButton theme={theme} onBack={() => setSettingsView('main')} />
      </div>

      <div style={{ padding: 4 }}>
        <DataBackupPanel modal={modal} theme={theme} getTextOpacity={getTextOpacity} />
      </div>
    </>
  );
};

export default DataSettingsView;
