import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Header from '@cloudscape-design/components/header';
import Table from '@cloudscape-design/components/table';
import TextFilter from '@cloudscape-design/components/text-filter';
import Pagination from '@cloudscape-design/components/pagination';
import Select from '@cloudscape-design/components/select';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Button from '@cloudscape-design/components/button';
import Box from '@cloudscape-design/components/box';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import Spinner from '@cloudscape-design/components/spinner';
import Badge from '@cloudscape-design/components/badge';
import Alert from '@cloudscape-design/components/alert';
import { api, type ApiOffer } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';
import ConfirmDialog from '../components/ConfirmDialog';

const PAGE_SIZE = 20;

const STATUS_TYPE: Record<string, 'success' | 'warning' | 'error' | 'stopped' | 'info' | 'pending'> = {
  DISCOVERED: 'pending', VALIDATED: 'pending', REVIEW_REQUIRED: 'warning',
  APPROVED: 'info', REJECTED: 'error', PUBLISHED: 'success', EXPIRED: 'stopped', DISABLED: 'stopped',
};

const BANKS = ['HNB', 'BOC', 'SAMPATH', 'NDB', 'DFCC', 'SEYLAN', 'PEOPLES', 'PABC', 'NSB', 'COMBANK'];

const STATUS_OPTIONS = [
  { label: 'All statuses', value: '' },
  { label: 'Published', value: 'PUBLISHED' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Review required', value: 'REVIEW_REQUIRED' },
  { label: 'Discovered', value: 'DISCOVERED' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Expired', value: 'EXPIRED' },
  { label: 'Disabled', value: 'DISABLED' },
];

const SCOPE_OPTIONS = [
  { label: 'All scopes', value: '' },
  { label: 'Online', value: 'ONLINE' },
  { label: 'Nationwide', value: 'NATIONWIDE' },
  { label: 'Explicit branch', value: 'EXPLICIT_BRANCH' },
  { label: 'Multiple branches', value: 'MULTIPLE_BRANCHES' },
  { label: 'District / region', value: 'DISTRICT_REGION' },
  { label: 'Selected outlets', value: 'SELECTED_OUTLETS' },
  { label: 'Unresolved', value: 'UNRESOLVED' },
];

type BulkAction = 'APPROVE' | 'REJECT' | 'UNPUBLISH' | 'DISABLE';

export default function OffersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialBank = (searchParams.get('bank') ?? '').toLowerCase();
  const initialStatus = (searchParams.get('status') ?? '').toUpperCase();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [bankFilter, setBankFilter] = useState(
    initialBank
      ? { label: initialBank.toUpperCase(), value: initialBank }
      : { label: 'All banks', value: '' }
  );
  const [statusFilter, setStatusFilter] = useState(
    STATUS_OPTIONS.find(o => o.value === initialStatus) ?? STATUS_OPTIONS[0]
  );
  const [scopeFilter, setScopeFilter] = useState(SCOPE_OPTIONS[0]);
  const [selected, setSelected] = useState<ApiOffer[]>([]);
  const [bulkConfirm, setBulkConfirm] = useState<BulkAction | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [reconcilePreviewCount, setReconcilePreviewCount] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, loading, error, refetch } = useApi(
    () => api.offers({
      bank: bankFilter.value || undefined,
      status: statusFilter.value || undefined,
      locationScope: scopeFilter.value || undefined,
      search: search || undefined,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    }),
    [page, search, bankFilter.value, statusFilter.value, scopeFilter.value]
  );

  const offers = data?.items ?? [];
  const total = data?.total ?? 0;

  function syncParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  }

  async function runBulk(action: BulkAction) {
    setBulkBusy(true);
    setActionError(null);
    setFeedback(null);
    try {
      const expectedUpdatedAtById: Record<string, string> = {};
      for (const o of selected) {
        if (o.updated_at) expectedUpdatedAtById[o.id] = o.updated_at;
      }
      const res = await api.bulkTransition(
        action,
        selected.map(o => o.id),
        `Bulk ${action.toLowerCase()} from Offers page`,
        expectedUpdatedAtById,
      );
      setFeedback(
        `${action}: ${res.succeeded}/${res.requested} succeeded` +
          (res.conflicts ? ` · ${res.conflicts} conflicted` : '') +
          (res.failed ? ` · ${res.failed} failed` : '')
      );
      setSelected([]);
      await refetch();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    } finally {
      setBulkBusy(false);
      setBulkConfirm(null);
    }
  }

  async function previewExpired() {
    setReconciling(true);
    setActionError(null);
    setFeedback(null);
    try {
      const res = await api.reconcileExpired(true);
      if (res.expiredCount === 0) {
        setFeedback('No expired published offers found.');
      } else {
        setReconcilePreviewCount(res.expiredCount);
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    } finally {
      setReconciling(false);
    }
  }

  async function confirmReconcileExpired() {
    setReconciling(true);
    setActionError(null);
    try {
      const res = await api.reconcileExpired(false);
      setFeedback(res.message);
      setReconcilePreviewCount(null);
      await refetch();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    } finally {
      setReconciling(false);
    }
  }

  return (
    <PageLayout
      title="Offers"
      description="All scraped offers from Neon Postgres — filter, bulk transition, or reconcile expired offers"
      counter={loading ? undefined : `(${total})`}
      breadcrumbs={[{ text: 'Offers', href: '/offers' }]}
      error={error}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button onClick={refetch}>Refresh</Button>
          <Button onClick={previewExpired} loading={reconciling}>Reconcile expired</Button>
          <Button variant="primary" onClick={() => navigate('/review-queue')}>Review queue</Button>
        </SpaceBetween>
      }
    >
      {feedback && <Alert type="success" dismissible onDismiss={() => setFeedback(null)}>{feedback}</Alert>}
      {actionError && <Alert type="error" dismissible onDismiss={() => setActionError(null)}>{actionError}</Alert>}

      <SpaceBetween direction="horizontal" size="s">
        <TextFilter
          filteringText={search}
          filteringPlaceholder="Search title or merchant"
          countText={loading ? undefined : `${total} matches`}
          onChange={e => { setSearch(e.detail.filteringText); setPage(1); setSelected([]); }}
        />
        <Select
          selectedOption={bankFilter}
          onChange={e => {
            const opt = e.detail.selectedOption as typeof bankFilter;
            setBankFilter(opt);
            syncParam('bank', opt.value);
            setPage(1);
            setSelected([]);
          }}
          options={[{ label: 'All banks', value: '' }, ...BANKS.map(b => ({ label: b, value: b.toLowerCase() }))]}
          placeholder="Bank"
        />
        <Select
          selectedOption={statusFilter}
          onChange={e => {
            const opt = e.detail.selectedOption as typeof statusFilter;
            setStatusFilter(opt);
            syncParam('status', opt.value);
            setPage(1);
            setSelected([]);
          }}
          options={STATUS_OPTIONS}
          placeholder="Status"
        />
        <Select
          selectedOption={scopeFilter}
          onChange={e => {
            setScopeFilter(e.detail.selectedOption as typeof scopeFilter);
            setPage(1);
            setSelected([]);
          }}
          options={SCOPE_OPTIONS}
          placeholder="Scope"
        />
      </SpaceBetween>

      <Table
        loading={loading}
        loadingText="Loading offers"
        selectionType="multi"
        selectedItems={selected}
        onSelectionChange={e => setSelected([...e.detail.selectedItems])}
        trackBy="id"
        columnDefinitions={[
          {
            id: 'bank', header: 'Bank', minWidth: 85,
            cell: (o: ApiOffer) => <Box fontWeight="bold">{o.bank.toUpperCase()}</Box>,
          },
          {
            id: 'title', header: 'Title', minWidth: 220,
            cell: (o: ApiOffer) => (
              <Button variant="link" onClick={() => navigate(`/offers/${o.id}/review`)}>
                {o.title}
              </Button>
            ),
          },
          { id: 'merchant', header: 'Merchant', minWidth: 140, cell: (o: ApiOffer) => o.merchant_name ?? '—' },
          { id: 'scope', header: 'Scope', minWidth: 120, cell: (o: ApiOffer) => <Badge color="grey">{o.location_scope ?? 'UNSET'}</Badge> },
          { id: 'discount', header: 'Discount', minWidth: 80, cell: (o: ApiOffer) => o.discount_percentage ?? '—' },
          {
            id: 'valid_to', header: 'Expires', minWidth: 105,
            cell: (o: ApiOffer) => o.valid_to ? new Date(o.valid_to).toLocaleDateString() : '—',
          },
          {
            id: 'rule_passed', header: 'Validation', minWidth: 115,
            cell: (o: ApiOffer) => (
              <StatusIndicator type={o.rule_passed ? 'success' : 'error'}>
                {o.rule_passed ? 'Passed' : `${o.rule_errors?.length ?? 1} error(s)`}
              </StatusIndicator>
            ),
          },
          {
            id: 'db_status', header: 'Status', minWidth: 125,
            cell: (o: ApiOffer) => (
              <StatusIndicator type={STATUS_TYPE[o.db_status] ?? 'info'}>{o.db_status}</StatusIndicator>
            ),
          },
          {
            id: 'updated_at', header: 'Updated', minWidth: 100,
            cell: (o: ApiOffer) => new Date(o.updated_at).toLocaleDateString(),
          },
        ]}
        items={offers}
        empty={
          <Box textAlign="center" color="inherit" padding={{ vertical: 'xxl' }}>
            {loading ? <Spinner /> : (
              <Box>
                <Box variant="p">No offers match the current filters</Box>
                <Box padding={{ top: 's' }}>
                  <Button variant="primary" onClick={() => navigate('/run-scraper')}>Run scraper</Button>
                </Box>
              </Box>
            )}
          </Box>
        }
        header={
          <Header
            variant="h2"
            counter={`(${total})`}
            actions={
              <SpaceBetween direction="horizontal" size="xs">
                <Button
                  disabled={selected.length !== 1 || bulkBusy}
                  iconName="notification"
                  onClick={() => navigate(`/notifications?offerId=${selected[0].id}`)}
                >
                  Send notification
                </Button>
                <Button disabled={selected.length === 0 || bulkBusy} onClick={() => setBulkConfirm('APPROVE')}>
                  Approve ({selected.length})
                </Button>
                <Button disabled={selected.length === 0 || bulkBusy} onClick={() => setBulkConfirm('UNPUBLISH')}>
                  Unpublish ({selected.length})
                </Button>
                <Button disabled={selected.length === 0 || bulkBusy} onClick={() => setBulkConfirm('DISABLE')}>
                  Disable ({selected.length})
                </Button>
                <Button disabled={selected.length === 0 || bulkBusy} onClick={() => setBulkConfirm('REJECT')}>
                  Reject ({selected.length})
                </Button>
              </SpaceBetween>
            }
          >
            Offer list
          </Header>
        }
        pagination={
          <Pagination
            currentPageIndex={page}
            pagesCount={Math.max(1, Math.ceil(total / PAGE_SIZE))}
            onChange={e => { setPage(e.detail.currentPageIndex); setSelected([]); }}
          />
        }
        variant="full-page"
        stickyHeader
      />

      <ConfirmDialog
        visible={bulkConfirm !== null}
        title={`${bulkConfirm ?? ''} ${selected.length} offer(s)?`}
        summary={`This will transition ${selected.length} selected offer(s) using action ${bulkConfirm}.`}
        consequences={[
          'Each transition is audited in offer_review_history',
          'Offers whose current status does not allow this transition will be reported as failed',
        ]}
        confirmLabel={`Confirm ${bulkConfirm ?? ''}`}
        tone={bulkConfirm === 'REJECT' || bulkConfirm === 'DISABLE' || bulkConfirm === 'UNPUBLISH' ? 'danger' : 'primary'}
        loading={bulkBusy}
        onConfirm={() => bulkConfirm && runBulk(bulkConfirm)}
        onDismiss={() => setBulkConfirm(null)}
      />

      <ConfirmDialog
        visible={reconcilePreviewCount !== null}
        title={`Expire ${reconcilePreviewCount ?? 0} published offer(s)?`}
        summary={`Found ${reconcilePreviewCount ?? 0} published offer(s) past their valid_to date.`}
        consequences={[
          'Transitions expired offers from PUBLISHED to EXPIRED',
          'Removes them from public API results immediately',
        ]}
        confirmLabel="Mark expired"
        tone="danger"
        loading={reconciling}
        onConfirm={confirmReconcileExpired}
        onDismiss={() => setReconcilePreviewCount(null)}
      />
    </PageLayout>
  );
}
