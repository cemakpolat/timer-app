import React from 'react';
import { SettingsBackButton } from './headerShared';
import { useModal } from '../../context/ModalContext';
import DataBackupPanel from '../panels/DataBackupPanel';
import '../../styles/ff-views.css';

const DataSettingsView = ({ theme, getTextOpacity, setSettingsView }) => {
  const modal = useModal();

  return (
    <div className="ff-view">
      <div className="ff-settings__header">
        <SettingsBackButton theme={theme} onBack={() => setSettingsView('main')} />
        <div className="ff-settings__title ff-settings__title--inline">Data &amp; Backup</div>
      </div>

      <DataBackupPanel modal={modal} theme={theme} getTextOpacity={getTextOpacity} />
    </div>
  );
};

export default DataSettingsView;
