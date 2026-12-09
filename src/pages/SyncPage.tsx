import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Header from '@cloudscape-design/components/header';
import Container from '@cloudscape-design/components/container';
import SpaceBetween from '@cloudscape-design/components/space-between';
import ColumnLayout from '@cloudscape-design/components/column-layout';
import Box from '@cloudscape-design/components/box';
import Button from '@cloudscape-design/components/button';
import Alert from '@cloudscape-design/components/alert';
import Spinner from '@cloudscape-design/components/spinner';
import Table from '@cloudscape-design/components/table';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import Badge from '@cloudscape-design/components/badge';
import Select from '@cloudscape-design/components/select';
import Tabs from '@cloudscape-design/components/tabs';
import { api, type ApiBulkSyncSummary, type ApiOffer, type ApiSyncRun } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';
import ConfirmDialog from '../components/ConfirmDialog';

const BANK_OPTIONS = [
  { label: 'All banks', value: '' },
  { label: 'HNB', value: 'hnb' },
  { label: 'BOC', value: 'boc' },
  { label: 'Sampath', value: 'sampath' },
  { label: 'NDB', value: 'ndb' },
  { label: 'DFCC', value: 'dfcc' },
  { label: 'Seylan', value: 'seylan' },
  { label: "People's Bank", value: 'peoples' },
  { label: 'Pan Asia (PABC)', value: 'pabc' },
  { label: 'NSB', value: 'nsb' },
  { label: 'Commercial Bank', value: 'combank' },
];

function duration(run: ApiSyncRun): string {
  if (!run.finished_at) return '—';
  const ms = new Date(run.finished_at).getTime() - new Date(run.started_at).getTime();
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}

export default function SyncPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'queue';

  const [bankFilter, setBankFilter] = useState(BANK_OPTIONS[0]);
  const [syncing, setSyncing] = useState(false);
  const [busyOfferId, setBusyOfferId] = useState<string | null>(null);
  const [rollbackTarget, setRollbackTarget] = useState<ApiSyncRun | null>(null);
  const [rollingBack, setRollingBack] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSummary, setLastSummary] = useState<ApiBulkSyncSummary | null>(null);

  const { data: preview, loading: previewLoading, error: previewError, refetch: refetchPreview } =
    useApi(() => api.syncPreview(), []);
  const { data: readyData, loading: readyLoading, error: readyError, refetch: refetchReady } =
    useApi(() => api.offers({ bank: bankFilter.value || undefined, view: 'ready_to_sync', limit: 200 }), [bankFilter.value]);
  const { data: runsData, loading: runsLoading, refetch: refetchRuns } =
    useApi(() => api.syncRuns(100), []);

  const readyItems = readyData?.items ?? [];
  const runs = runsData?.items ?? [];

  function refreshAll() {
    refetchPreview();
    refetchReady();
    refetchRuns();
  }

  async function runBulkSync() {
    setSyncing(true);
    setSyncError(null);
    setFeedback(null);
    try {
      const summary = await api.bulkSync();
      setLastSummary(summary);
      setFeedback(`Published ${summary.published}, updated ${summary.updated}, unchanged ${summary.unchanged}, failed ${summary.failed}`);
      refreshAll();
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : String(e));
    } finally {
      setSyncing(false);
    }
  }

  async function syncSingle(id: string) {
    setBusyOfferId(id);
    setSyncError(null);
    setFeedback(null);
    try {
      const res = await api.syncOffer(id);
      setFeedback(`Offer synced: ${res.outcome}${res.reason ? ` (${res.reason})` : ''}`);
      refreshAll();
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyOfferId(null);
    }
  }

  async function confirmRollback() {
    if (!rollbackTarget) return;
    setRollingBack(true);
    setSyncError(null);
    setFeedback(null);
    try {
      const res = await api.rollbackSyncRun(rollbackTarget.id, 'Operator rollback from Publish & Sync');
      setFeedback(res.message || `Rollback completed (${res.outcome})`);
      setRollbackTarget(null);
      refreshAll();
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : String(e));
    } finally {
      setRollingBack(false);
    }
  }

  async function runReconcileExpired() {
    setReconciling(true);
    setSyncError(null);
    setFeedback(null);
    try {
      const res = await api.reconcileExpired(false);
      setFeedback(res.message);
      refreshAll();
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : String(e));
    } finally {
      setReconciling(false);
    }
  }

  return (
    <PageLayout
      title="Publish & Sync"
      description="Publish APPROVED offers to live consumer API, reconcile expired offers, and manage sync history"
      breadcrumbs={[{ text: 'Publish & sync', href: '/sync' }]}
      error={previewError || readyError}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button onClick={refreshAll}>Refresh</Button>
          <Button onClick={runReconcileExpired} loading={reconciling}>Reconcile expired</Button>
          <Button
            variant="primary"
            onClick={runBulkSync}
            loading={syncing}
            disabled={(preview?.approvedReady ?? 0) === 0}
          >
            Publish all approved ({preview?.approvedReady ?? 0})
          </Button>
        </SpaceBetween>
      }
    >
      {feedback && <Alert type="success" dismissible onDismiss={() => setFeedback(null)}>{feedback}</Alert>}
      {syncError && <Alert type="error" header="Sync action failed" dismissible onDismiss={() => setSyncError(null)}>{syncError}</Alert>}

      <Container header={<Header variant="h2">Publication pipeline summary</Header>}>
        {previewLoading ? <Spinner /> : (
          <ColumnLayout columns={5} variant="text-grid">
            <div><Box variant="awsui-key-label">Approved &amp; ready</Box><Box variant="awsui-value-large">{preview?.approvedReady ?? 0}</Box></div>
            <div><Box variant="awsui-key-label">Review required</Box><Box variant="awsui-value-large">{preview?.reviewRequired ?? 0}</Box></div>
            <div><Box variant="awsui-key-label">Rejected</Box><Box variant="awsui-value-large">{preview?.rejected ?? 0}</Box></div>
            <div><Box variant="awsui-key-label">Already published</Box><Box variant="awsui-value-large">{preview?.alreadyPublished ?? 0}</Box></div>
            <div><Box variant="awsui-key-label">Changed existing</Box><Box variant="awsui-value-large">{preview?.changedExisting ?? 0}</Box></div>
          </ColumnLayout>
        )}
        {lastSummary && (
          <Box margin={{ top: 'm' }}>
            <ColumnLayout columns={4} variant="text-grid">
              <div><Box variant="awsui-key-label">Last run published</Box><StatusIndicator type="success">{lastSummary.published}</StatusIndicator></div>
              <div><Box variant="awsui-key-label">Updated</Box><StatusIndicator type="info">{lastSummary.updated}</StatusIndicator></div>
              <div><Box variant="awsui-key-label">Unchanged</Box><Box>{lastSummary.unchanged}</Box></div>
              <div><Box variant="awsui-key-label">Failed</Box><StatusIndicator type={lastSummary.failed > 0 ? 'error' : 'success'}>{lastSummary.failed}</StatusIndicator></div>
            </ColumnLayout>
          </Box>
        )}
      </Container>

      <Tabs
        activeTabId={activeTab}
        onChange={e => setSearchParams({ tab: e.detail.activeTabId }, { replace: true })}
        tabs={[
          {
            id: 'queue',
            label: `Ready to publish (${readyItems.length})`,
            content: (
              <SpaceBetween size="m">
                <Select
                  selectedOption={bankFilter}
                  onChange={e => setBankFilter(e.detail.selectedOption as typeof bankFilter)}
                  options={BANK_OPTIONS}
                  placeholder="Filter by bank"
                />
                <Table
                  loading={readyLoading}
                  loadingText="Loading approved offers..."
                  header={<Header variant="h2" counter={`(${readyItems.length})`}>Approved offers pending publish</Header>}
                  columnDefinitions={[
                    { id: 'bank', header: 'Bank', width: 90, cell: (o: ApiOffer) => <Badge color="blue">{o.bank.toUpperCase()}</Badge> },
                    {
                      id: 'op', header: 'Operation', width: 110,
                      cell: (o: ApiOffer) => (
                        <Badge color={o.has_pending_candidate || o.change_status === 'CHANGED' ? 'blue' : 'green'}>
                          {o.has_pending_candidate || o.change_status === 'CHANGED' ? 'UPDATE' : 'INSERT'}
                        </Badge>
                      ),
                    },
                    {
                      id: 'title', header: 'Offer',
                      cell: (o: ApiOffer) => <Button variant="link" onClick={() => navigate(`/offers/${o.id}/review`)}>{o.title}</Button>,
                    },
                    { id: 'merchant', header: 'Merchant', cell: (o: ApiOffer) => o.merchant_name ?? '—' },
                    { id: 'updated', header: 'Approved', cell: (o: ApiOffer) => new Date(o.updated_at).toLocaleString() },
                    {
                      id: 'actions', header: 'Actions', width: 190,
                      cell: (o: ApiOffer) => (
                        <SpaceBetween direction="horizontal" size="xs">
                          <Button variant="primary" loading={busyOfferId === o.id} onClick={() => syncSingle(o.id)}>Publish</Button>
                          <Button onClick={() => navigate(`/offers/${o.id}/review`)}>Review</Button>
                        </SpaceBetween>
                      ),
                    },
                  ]}
                  items={readyItems}
                  empty={<Box textAlign="center" color="inherit" padding={{ vertical: 'xl' }}>No approved offers waiting to publish. Approve offers in the Review Queue first.</Box>}
                  variant="embedded"
                />
              </SpaceBetween>
            ),
          },
          {
            id: 'history',
            label: `Sync history (${runs.length})`,
            content: (
              <Table
                loading={runsLoading}
                loadingText="Loading sync runs..."
                header={<Header variant="h2" counter={`(${runs.length})`}>Publication sync runs</Header>}
                columnDefinitions={[
                  { id: 'started', header: 'Started', cell: (r: ApiSyncRun) => new Date(r.started_at).toLocaleString() },
                  { id: 'duration', header: 'Duration', cell: duration },
                  {
                    id: 'status', header: 'Status',
                    cell: (r: ApiSyncRun) => (
                      <StatusIndicator type={r.status === 'completed' ? 'success' : r.status === 'failed' ? 'error' : 'in-progress'}>
                        {r.status}
                      </StatusIndicator>
                    ),
                  },
                  { id: 'published', header: 'Published', cell: (r: ApiSyncRun) => r.published_count ?? 0 },
                  { id: 'updated', header: 'Updated', cell: (r: ApiSyncRun) => r.updated_count ?? 0 },
                  { id: 'unchanged', header: 'Unchanged', cell: (r: ApiSyncRun) => r.unchanged_count ?? 0 },
                  { id: 'failed', header: 'Failed', cell: (r: ApiSyncRun) => r.failed_count ?? 0 },
                  { id: 'triggered_by', header: 'Triggered by', cell: (r: ApiSyncRun) => r.triggered_by ?? '—' },
                  {
                    id: 'actions', header: 'Actions', width: 120,
                    cell: (r: ApiSyncRun) => (
                      <Button onClick={() => setRollbackTarget(r)} disabled={r.status !== 'completed'}>
                        Rollback
                      </Button>
                    ),
                  },
                ]}
                items={runs}
                empty={<Box textAlign="center" color="inherit" padding={{ vertical: 'xl' }}>No publication sync runs yet.</Box>}
                variant="embedded"
              />
            ),
          },
        ]}
      />

      <ConfirmDialog
        visible={rollbackTarget !== null}
        title="Rollback publication sync run?"
        summary={`This will attempt to revert offers published in run ${rollbackTarget?.id ?? ''}.`}
        consequences={[
          'Reverts affected offers to their pre-sync state where history is available',
          'Recorded in offer_review_history',
        ]}
        confirmLabel="Rollback run"
        tone="danger"
        loading={rollingBack}
        onConfirm={confirmRollback}
        onDismiss={() => setRollbackTarget(null)}
      />
    </PageLayout>
  );
}
