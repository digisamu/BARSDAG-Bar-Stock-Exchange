import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, download } from '../../shared/api';
import { fileSize, localDateTime } from '../../shared/format';
import type { BackupFile } from '../../shared/types';
import { useAction, useApp } from '../context';
import { Button, Card, PageHeader } from '../components/ui';

export function Backups() {
  const { fail } = useApp();
  const [files, setFiles] = useState<BackupFile[] | null>(null);
  // Set when the database cannot be backed up from here (PostgreSQL): the server's explanation.
  const [unsupported, setUnsupported] = useState<string | null>(null);

  const load = useCallback(() => {
    api.get<BackupFile[]>('/api/backups')
      .then(setFiles)
      .catch((error) => {
        if (error instanceof ApiError && error.status === 409) setUnsupported(error.message);
        else fail(error);
      });
  }, [fail]);
  useEffect(load, [load]);
  const { busy, run } = useAction(load);

  if (unsupported) {
    return (
      <>
        <PageHeader title="Backups" />
        <Card><p>{unsupported}</p></Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Backups"
        actions={<Button variant="primary" busy={busy} onClick={() => run(() => api.post('/api/backups'), 'Backup made')}>Back up now</Button>}
      />
      <Card>
        {files === null ? (
          <p className="muted">Loading backups…</p>
        ) : files.length === 0 ? (
          <p className="muted">No backups yet. The first one is made when the day is closed.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>File</th><th>Made</th><th className="num">Size</th><th /></tr></thead>
              <tbody>
                {files.map((file) => (
                  <tr key={file.name}>
                    <td className="mono">{file.name}</td>
                    <td>{localDateTime(file.createdAt)}</td>
                    <td className="num">{fileSize(file.sizeBytes)}</td>
                    <td className="actions">
                      <Button variant="link" onClick={() => download(`/api/backups/${encodeURIComponent(file.name)}`, file.name).catch(fail)}>
                        Download
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="muted small">
        A backup is made every time a day is closed, and the newest 30 are kept. Keep a copy off this computer too:
        download one now and then, or point <code>BARSDAG_BACKUP_DIR</code> at a USB stick or a cloud-synced folder.
      </p>
    </>
  );
}
