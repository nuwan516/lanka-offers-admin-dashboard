import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Box from '@cloudscape-design/components/box';
import Table from '@cloudscape-design/components/table';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import Button from '@cloudscape-design/components/button';
import Container from '@cloudscape-design/components/container';
import ColumnLayout from '@cloudscape-design/components/column-layout';
import Select from '@cloudscape-design/components/select';
import TextFilter from '@cloudscape-design/components/text-filter';
import Pagination from '@cloudscape-design/components/pagination';
import Badge from '@cloudscape-design/components/badge';
import Alert from '@cloudscape-design/components/alert';
import { api } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';

const PAGE_SIZE = 25;
const BANKS = ['hnb', 'boc', 'sampath', 'ndb', 'dfcc', 'seylan', 'peoples', 'pabc', 'nsb', 'combank'];

export default function BranchesPage() {
  const navigate = useNavigate();
  const [bankFilter, setBankFilter] = useState({ label: 'All banks', value: '' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [backfilling, setBackfilling] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, loading, error, refetch } = useApi(
    () =>
      api.geoBranches({
        bank: bankFilter.value || undefined,
        search: search.trim() || undefined,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      }),
    [bankFilter.value, search, page]
  );

  const { data: geoStats, refetch: refetchStats } = useApi(() => api.geoStats(), []);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  async function handleBackfill() {
    setBackfilling(true);
    setActionError(null);
    setFeedback(null);
    try {
      const res = await api.geoBackfill();
      setFeedback(res.message);
      await Promise.all([refetch(), refetchStats()]);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    } finally {
      setBackfilling(false);
    }
  }

  return (
    <PageLayout
      title="Merchant Branches"
      description="Verified PostGIS branch pins stored in offer_branches — backed directly by Neon Postgres"
      counter={loading ? undefined : `(${total})`}
      breadcrumbs={[{ text: 'Branches', href: '/branches' }]}
      error={error}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button onClick={() => { refetch(); refetchStats(); }}>Refresh</Button>
          <Button onClick={handleBackfill} loading={backfilling}>Backfill PostGIS</Button>
          <Button variant="primary" onClick={() => navigate('/geo-map')}>Open Geo Map</Button>
        </SpaceBetween>
      }
    >
      {feedback && <Alert type="success" dismissible onDismiss={() => setFeedback(null)}>{feedback}</Alert>}
      {actionError && <Alert type="error" dismissible onDismiss={() => setActionError(null)}>{actionError}</Alert>}

      <Container header={<Header variant="h2">Branch Coverage Summary</Header>}>
        <ColumnLayout columns={4} variant="text-grid">
          <div>
            <Box variant="awsui-key-label">Matching Branches</Box>
            <Box variant="awsui-value-large">{total}</Box>
          </div>
          <div>
            <Box variant="awsui-key-label">Published Offers with Geometry</Box>
            <StatusIndicator type="success">{geoStats?.offersWithGeom ?? '—'}</StatusIndicator>
          </div>
          <div>
            <Box variant="awsui-key-label">Published Coverage</Box>
            <Box variant="awsui-value-large">
              {geoStats ? `${Number(geoStats.coveragePercent ?? 0).toFixed(1)}%` : '—'}
            </Box>
          </div>
          <div>
            <Box variant="awsui-key-label">Published Offers Total</Box>
            <Box variant="awsui-value-large">{geoStats?.totalOffers ?? '—'}</Box>
          </div>
        </ColumnLayout>
      </Container>

      <SpaceBetween direction="horizontal" size="s">
        <TextFilter
          filteringText={search}
          filteringPlaceholder="Search branch, address, merchant, or offer..."
          onChange={e => { setSearch(e.detail.filteringText); setPage(1); }}
        />
        <Select
          selectedOption={bankFilter}
          onChange={e => { setBankFilter(e.detail.selectedOption as typeof bankFilter); setPage(1); }}
          options={[
            { label: 'All banks', value: '' },
            ...BANKS.map(b => ({ label: b.toUpperCase(), value: b })),
          ]}
        />
      </SpaceBetween>

      <Table
        loading={loading}
        loadingText="Loading PostGIS branches..."
        header={<Header variant="h2" counter={`(${total})`}>Verified Branches</Header>}
        columnDefinitions={[
          {
            id: 'bank',
            header: 'Bank',
            width: 90,
            cell: b => <Badge color="blue">{b.bank.toUpperCase()}</Badge>,
          },
          {
            id: 'branch_name',
            header: 'Branch / Merchant',
            cell: b => (
              <SpaceBetween size="xxs">
                <Box fontWeight="bold">{b.branch_name || b.merchant_name || 'Verified branch'}</Box>
                <Button variant="inline-link" onClick={() => navigate(`/offers/${b.offer_id}/review`)}>
                  {b.offer_title}
                </Button>
              </SpaceBetween>
            ),
          },
          {
            id: 'address',
            header: 'Address',
            cell: b => <Box fontSize="body-s" color="text-body-secondary">{b.branch_address || '—'}</Box>,
          },
          {
            id: 'scope',
            header: 'Scope',
            width: 150,
            cell: b => <Badge color="grey">{b.location_scope ?? 'UNSET'}</Badge>,
          },
          {
            id: 'coords',
            header: 'Coordinates',
            width: 170,
            cell: b => (
              <span style={{ fontFamily: 'monospace', fontSize: 13 }}>
                {Number(b.lat).toFixed(5)}, {Number(b.lng).toFixed(5)}
              </span>
            ),
          },
          {
            id: 'status',
            header: 'Offer Status',
            width: 120,
            cell: b => (
              <StatusIndicator type={b.db_status === 'PUBLISHED' ? 'success' : 'info'}>
                {b.db_status}
              </StatusIndicator>
            ),
          },
          {
            id: 'actions',
            header: 'Actions',
            width: 180,
            cell: b => (
              <SpaceBetween direction="horizontal" size="xxs">
                <Button
                  variant="inline-link"
                  href={`https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lng}`}
                  target="_blank"
                >
                  Google Maps
                </Button>
                <Button variant="inline-link" onClick={() => navigate(`/offers/${b.offer_id}/review`)}>
                  Review
                </Button>
              </SpaceBetween>
            ),
          },
        ]}
        items={items}
        empty={
          <Box textAlign="center" color="inherit" padding={{ vertical: 'xxl' }}>
            No verified branches match your filter. Click <strong>Backfill PostGIS</strong> to sync branch coordinates from resolved offers.
          </Box>
        }
        pagination={
          <Pagination
            currentPageIndex={page}
            pagesCount={Math.max(1, Math.ceil(total / PAGE_SIZE))}
            onChange={e => setPage(e.detail.currentPageIndex)}
          />
        }
        variant="full-page"
        stickyHeader
      />
    </PageLayout>
  );
}
