import { useNavigate } from 'react-router-dom';
import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Box from '@cloudscape-design/components/box';
import Table from '@cloudscape-design/components/table';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import Button from '@cloudscape-design/components/button';
import { api, type ApiSyncRun } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';

function duration(run: ApiSyncRun): string {
  if (!run.finished_at) return '—';
  const ms = new Date(run.finished_at).getTime() - new Date(run.started_at).getTime();
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}

function statusType(status: string): 'success' | 'error' | 'in-progress' | 'stopped' {
  if (status === 'completed') return 'success';
  if (status === 'failed') return 'error';
  if (status === 'running') return 'in-progress';
  return 'stopped';
}

export default function SyncHistoryPage() {
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useApi(() => api.syncRuns(100), []);
  const runs = data?.items ?? [];

  return (
    <PageLayout
      title="Sync history"
      description="Publication sync runs — when approved offers were pushed live"
      counter={loading ? undefined : `(${runs.length})`}
      breadcrumbs={[{ text: 'Sync history', href: '/sync-history' }]}
      error={error}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button iconName="refresh" onClick={refetch}>Refresh</Button>
          <Button onClick={() => navigate('/sync-queue')}>Sync queue</Button>
          <Button variant="primary" onClick={() => navigate('/sync')}>Open sync</Button>
        </SpaceBetween>
      }
    >
      <Table
        loading={loading}
        loadingText="Loading sync history"
        columnDefinitions={[
          {
            id: 'started_at',
            header: 'Started',
            cell: (r: ApiSyncRun) => new Date(r.started_at).toLocaleString(),
          },
          { id: 'duration', header: 'Duration', cell: duration },
          {
            id: 'status',
            header: 'Status',
            cell: (r: ApiSyncRun) => (
              <StatusIndicator type={statusType(r.status)}>{r.status}</StatusIndicator>
            ),
          },
          { id: 'published', header: 'Published', cell: (r: ApiSyncRun) => r.published_count ?? 0 },
          { id: 'updated', header: 'Updated', cell: (r: ApiSyncRun) => r.updated_count ?? 0 },
          { id: 'unchanged', header: 'Unchanged', cell: (r: ApiSyncRun) => r.unchanged_count ?? 0 },
          { id: 'failed', header: 'Failed', cell: (r: ApiSyncRun) => r.failed_count ?? 0 },
          { id: 'triggered_by', header: 'Triggered by', cell: (r: ApiSyncRun) => r.triggered_by ?? '—' },
        ]}
        items={runs}
        empty={
          <Box textAlign="center" color="inherit" padding={{ vertical: 'xxl' }}>
            No publication sync runs yet. Approve offers, then run Sync.
          </Box>
        }
        header={<Header variant="h2" counter={`(${runs.length})`}>Publication sync runs</Header>}
        variant="full-page"
        stickyHeader
      />
    </PageLayout>
  );
}
