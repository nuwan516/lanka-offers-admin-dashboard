import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Header from '@cloudscape-design/components/header';
import Table from '@cloudscape-design/components/table';
import TextFilter from '@cloudscape-design/components/text-filter';
import Pagination from '@cloudscape-design/components/pagination';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Button from '@cloudscape-design/components/button';
import Box from '@cloudscape-design/components/box';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import Select from '@cloudscape-design/components/select';
import Alert from '@cloudscape-design/components/alert';
import { api, type ApiOffer } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';
import ConfirmDialog from '../components/ConfirmDialog';
import { REVIEW_QUEUE_NAV_LIMIT, saveReviewQueueNav } from '../lib/review-queue-nav';

const PAGE_SIZE = 25;

type ViewFilter =
  | 'all'
  | 'new'
  | 'changed'
  | 'staged'
  | 'low_confidence'
  | 'validation_failed'
  | 'geo_issues'
  | 'approved'
  | 'rejected'
  | 'published';

const VIEWS: Array<{ label: string; value: ViewFilter }> = [
  { label: 'All', value: 'all' },
  { label: 'New', value: 'new' },
  { label: 'Changed (awaiting review)', value: 'changed' },
  { label: 'Staged scrape update', value: 'staged' },
  { label: 'Low confidence', value: 'low_confidence' },
  { label: 'Validation failed', value: 'validation_failed' },
  { label: 'Geo issues', value: 'geo_issues' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'Published', value: 'published' },
];

const STATUS_TYPE: Record<string, 'success' | 'warning' | 'error' | 'stopped' | 'info' | 'pending'> = {
  DISCOVERED: 'pending', VALIDATED: 'pending', REVIEW_REQUIRED: 'warning',
  APPROVED: 'info', REJECTED: 'error', PUBLISHED: 'success', EXPIRED: 'stopped', DISABLED: 'stopped',
};

function viewFromParam(raw: string | null): { label: string; value: ViewFilter } {
  const match = VIEWS.find((v) => v.value === raw);
  return match ?? { label: 'Changed (awaiting review)', value: 'changed' };
}

export default function ReviewQueuePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const bankFilter = searchParams.get('bank') ?? undefined;
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [view, setView] = useState(() => viewFromParam(searchParams.get('view')));
  const [selected, setSelected] = useState<ApiOffer[]>([]);
  const [bulkConfirm, setBulkConfirm] = useState<null | 'APPROVE' | 'REJECT'>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);
  const [bulkError, setBulkError] = useState<string | null>(null);

  const offset = (page - 1) * PAGE_SIZE;
  const listFilters = {
    search: search || undefined,
    bank: bankFilter,
    view: view.value === 'all' ? undefined : view.value,
  };
  const { data, loading, error, refetch } = useApi(
    () => api.offers({
      ...listFilters,
      limit: PAGE_SIZE,
      offset,
    }),
    [search, bankFilter, view.value, page]
  );

  // Ordered id list for workspace Prev/Next across the active filter set.
  const { data: navData } = useApi(
    () => api.offers({
      ...listFilters,
      limit: REVIEW_QUEUE_NAV_LIMIT,
      offset: 0,
    }),
    [search, bankFilter, view.value]
  );

  useEffect(() => {
    if (!navData?.items) return;
    saveReviewQueueNav({
      ids: navData.items.map((o) => o.id),
      total: navData.total,
      view: view.value,
      bank: bankFilter,
      search: search || undefined,
    });
  }, [navData, view.value, bankFilter, search]);

  const pageItems = data?.items ?? [];
  const total = data?.total ?? 0;
  const pagesCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const navTruncated = (navData?.total ?? 0) > REVIEW_QUEUE_NAV_LIMIT;

  function updateView(next: { label: string; value: ViewFilter }) {
    setView(next);
    setPage(1);
    setSelected([]);
    const nextParams = new URLSearchParams(searchParams);
    if (next.value === 'changed') nextParams.delete('view');
    else nextParams.set('view', next.value);
    setSearchParams(nextParams, { replace: true });
  }

  function clearBankFilter() {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('bank');
    setSearchParams(nextParams, { replace: true });
    setPage(1);
    setSelected([]);
  }

  async function runBulk(action: 'APPROVE' | 'REJECT') {
    setBulkBusy(true);
    setBulkError(null);
    setBulkFeedback(null);
    try {
      const expectedUpdatedAtById: Record<string, string> = {};
      for (const o of selected) {
        if (o.updated_at) expectedUpdatedAtById[o.id] = o.updated_at;
      }
      const result = await api.bulkTransition(
        action,
        selected.map((o) => o.id),
        action === 'REJECT' ? 'Bulk reject from review queue' : 'Bulk approve from review queue',
        expectedUpdatedAtById,
      );
      setBulkFeedback(
        `${action === 'APPROVE' ? 'Approved' : 'Rejected'} ${result.succeeded}/${result.requested}` +
          (result.conflicts ? ` · ${result.conflicts} conflicted (skipped)` : '') +
          (result.failed ? ` · ${result.failed} failed` : '') +
          ' — publish remains a separate step'
      );
      setSelected([]);
      await refetch();
    } catch (e) {
      setBulkError(e instanceof Error ? e.message : String(e));
    } finally {
      setBulkBusy(false);
      setBulkConfirm(null);
    }
  }

  return (
    <PageLayout
      title="Review queue"
      description="Offers awaiting review, correction, or approval — server-filtered from Neon Postgres"
      counter={loading ? undefined : `(${total})`}
      breadcrumbs={[{ text: 'Review queue', href: '/review-queue' }]}
      error={error}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button onClick={refetch}>Refresh</Button>
          <Button variant="primary" onClick={() => navigate('/offers')}>All offers</Button>
        </SpaceBetween>
      }
    >

      {bankFilter && (
        <Alert
          type="info"
          dismissible
          onDismiss={clearBankFilter}
          action={<Button onClick={clearBankFilter}>Clear bank filter</Button>}
        >
          Filtered to bank <strong>{bankFilter.toUpperCase()}</strong>
        </Alert>
      )}

      {bulkFeedback && <Alert type="success" dismissible onDismiss={() => setBulkFeedback(null)}>{bulkFeedback}</Alert>}
      {bulkError && <Alert type="error" dismissible onDismiss={() => setBulkError(null)}>{bulkError}</Alert>}
      {navTruncated && !loading && (
        <Alert type="info">
          Prev/Next in the review workspace covers the first {REVIEW_QUEUE_NAV_LIMIT} of {navData?.total} matching offers.
          Narrow the filter if you need to walk further.
        </Alert>
      )}

      <SpaceBetween direction="horizontal" size="s">
        <TextFilter
          filteringText={search}
          filteringPlaceholder="Search title or merchant"
          onChange={e => { setSearch(e.detail.filteringText); setPage(1); setSelected([]); }}
        />
        <Select
          selectedOption={view}
          onChange={e => updateView(e.detail.selectedOption as typeof view)}
          options={VIEWS}
        />
      </SpaceBetween>

      <Table
        loading={loading}
        loadingText="Loading review queue"
        selectionType="multi"
        selectedItems={selected}
        onSelectionChange={e => setSelected([...e.detail.selectedItems])}
        trackBy="id"
        columnDefinitions={[
          { id: 'bank', header: 'Bank', width: 90, cell: (o: ApiOffer) => <Box fontWeight="bold">{o.bank.toUpperCase()}</Box> },
          {
            id: 'title', header: 'Offer',
            cell: (o: ApiOffer) => (
              <Button variant="link" onClick={() => navigate(`/offers/${o.id}/review`)}>{o.title}</Button>
            ),
          },
          { id: 'merchant', header: 'Merchant', cell: (o: ApiOffer) => o.merchant_name ?? '—' },
          { id: 'change', header: 'Change', cell: (o: ApiOffer) => o.has_pending_candidate ? 'CHANGED (staged)' : (o.change_status ?? '—') },
          {
            id: 'rule_passed', header: 'Validation',
            cell: (o: ApiOffer) => (
              <StatusIndicator type={o.rule_passed ? 'success' : 'error'}>
                {o.rule_passed ? 'Passed' : `${o.rule_errors?.length ?? 1} error(s)`}
              </StatusIndicator>
            ),
          },
          {
            id: 'llm_score', header: 'LLM score',
            cell: (o: ApiOffer) => {
              if (o.llm_score == null) return '—';
              const type = o.llm_score >= 80 ? 'success' : o.llm_score >= 60 ? 'warning' : 'error';
              return <StatusIndicator type={type}>{o.llm_score}/100</StatusIndicator>;
            },
          },
          { id: 'geo_status', header: 'Geo', cell: (o: ApiOffer) => o.geo_status ?? '—' },
          {
            id: 'db_status', header: 'Lifecycle',
            cell: (o: ApiOffer) => <StatusIndicator type={STATUS_TYPE[o.db_status] ?? 'info'}>{o.db_status}</StatusIndicator>,
          },
          { id: 'updated_at', header: 'Updated', cell: (o: ApiOffer) => new Date(o.updated_at).toLocaleDateString() },
        ]}
        items={pageItems}
        empty={
          <Box textAlign="center" color="inherit" padding={{ vertical: 'xxl' }}>
            {error ? 'API unavailable' : 'No items in this view.'}
          </Box>
        }
        header={
          <Header
            variant="h2"
            counter={`(${total})`}
            actions={
              <SpaceBetween direction="horizontal" size="xs">
                <Button
                  disabled={selected.length === 0 || bulkBusy}
                  onClick={() => setBulkConfirm('APPROVE')}
                >
                  Approve selected ({selected.length})
                </Button>
                <Button
                  disabled={selected.length === 0 || bulkBusy}
                  onClick={() => setBulkConfirm('REJECT')}
                >
                  Reject selected ({selected.length})
                </Button>
              </SpaceBetween>
            }
          >
            Queue
          </Header>
        }
        pagination={
          <Pagination
            currentPageIndex={page}
            pagesCount={pagesCount}
            onChange={e => { setPage(e.detail.currentPageIndex); setSelected([]); }}
          />
        }
        variant="full-page"
        stickyHeader
      />

      <ConfirmDialog
        visible={bulkConfirm === 'APPROVE'}
        title={`Approve ${selected.length} offer(s)?`}
        summary="Selected offers will move to APPROVED. They will not be visible to consumers until you publish from the sync queue."
        consequences={[
          'Each offer is transitioned individually with audit history',
          'Provenance checks still apply — failures are reported per offer',
          'This does not publish',
        ]}
        confirmLabel="Approve selected"
        loading={bulkBusy}
        onConfirm={() => runBulk('APPROVE')}
        onDismiss={() => setBulkConfirm(null)}
      />

      <ConfirmDialog
        visible={bulkConfirm === 'REJECT'}
        title={`Reject ${selected.length} offer(s)?`}
        summary="Selected offers (or their staged candidates) will be rejected and will not publish."
        consequences={[
          'Published live offers keep showing their current public values if only a staged update is rejected',
          'Each rejection is audited',
        ]}
        warning="Rejection is reversible only by sending the offer back through review."
        confirmLabel="Reject selected"
        tone="danger"
        loading={bulkBusy}
        onConfirm={() => runBulk('REJECT')}
        onDismiss={() => setBulkConfirm(null)}
      />
    </PageLayout>
  );
}
