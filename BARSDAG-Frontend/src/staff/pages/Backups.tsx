import { useCallback, useEffect, useState } from 'react';
import { DatabaseBackup, Download, Info } from 'lucide-react';
import { api, ApiError, download } from '../../shared/api';
import { fileSize, localDateTime } from '../../shared/format';
import type { BackupFile } from '../../shared/types';
import { useApp } from '../context';
import { Button, Card, Empty, PageHeader } from '../components/ui';

export function Backups() {
  const { notify, fail } = useApp();
  const [files, setFiles] = useState<BackupFile[] | null>(null);
  const [unsupported, setUnsupported] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.get<BackupFile[]>('/api/backups')
      .then(setFiles)
      .catch((error) => {
        if (error instanceof ApiError && error.status === 409) setUnsupported(error.message);
        else fail(error);
      });
  }, [fail]);
  useEffect(load, [load]);

  async function backUpNow() {
    setBusy(true);
    try {
      const file = await api.post<BackupFile>('/api/backups');
      notify(`Backup ${file.name} made`);
      load();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Backups"
        subtitle="A copy of the whole database is made every time a day is closed. The newest 30 are kept."
        actions={!unsupported && <Button variant="primary" icon={<DatabaseBackup size={18} />} busy={busy} onClick={backUpNow}>Back up now</Button>}
      />
      {unsupported ? (
        <Card><div className="notice-row"><Info size={20} /><p>{unsupported}</p></div></Card>
      ) : (
        <Card>
          <div className="notice-row subtle">
            <Info size={18} />
            <p>Keep a copy off this computer too: download a backup now and then, or point <code>BARSDAG_BACKUP_DIR</code> at a USB stick or a cloud-synced folder.</p>
          </div>
          {files === null ? (
            <div className="loading">Loading backups…</div>
          ) : files.length === 0 ? (
            <Empty icon={<DatabaseBackup size={28} />} title="No backups yet">The first one is made when the day is closed, or press “Back up now”.</Empty>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>File</th><th>Made</th><th className="num">Size</th><th aria-label="Download" /></tr></thead>
                <tbody>
                  {files.map((file) => (
                    <tr key={file.name}>
                      <td className="mono">{file.name}</td>
                      <td>{localDateTime(file.createdAt)}</td>
                      <td className="num">{fileSize(file.sizeBytes)}</td>
                      <td className="actions">
                        <Button variant="ghost" size="sm" icon={<Download size={16} />}
                          onClick={() => download(`/api/backups/${encodeURIComponent(file.name)}`, file.name).catch(fail)}>Download</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </>
  );
}
