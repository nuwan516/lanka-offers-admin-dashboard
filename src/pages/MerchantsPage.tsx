import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Box from '@cloudscape-design/components/box';
import Table from '@cloudscape-design/components/table';
import TextFilter from '@cloudscape-design/components/text-filter';
import Button from '@cloudscape-design/components/button';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';

interface MerchantRow {
  name: string;
  offer_count: number;
  bank_count: number;
  observed_scopes: string[];
}

export default function MerchantsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const { data, loading, error, refetch } = useApi(() => api.merchants(200), []);

  const merchants: MerchantRow[] = (data?.items ?? [])
    .map((m) => ({
      name: m.name,
      offer_count: m.offer_count,
      bank_count: m.bank_count,
      observed_scopes: m.observed_scopes ?? [],
    }))
    .filter((m) => !search || m.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <PageLayout
      title="Merchants"
      description="Canonical merchants from published offers in Neon Postgres"
      counter={loading ? undefined : `(${merchants.length})`}
      breadcrumbs={[{ text: 'Merchants', href: '/merchants' }]}
      error={error}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button iconName="refresh" onClick={refetch}>Refresh</Button>
          <Button onClick={() => navigate('/offers')}>All offers</Button>
        </SpaceBetween>
      }
    >
      <TextFilter
        filteringText={search}
        filteringPlaceholder="Filter merchants"
        onChange={(e) => setSearch(e.detail.filteringText)}
      />

      <Table
        loading={loading}
        loadingText="Loading merchants"
        columnDefinitions={[
          {
            id: 'name',
            header: 'Merchant',
            cell: (m: MerchantRow) => (
              <Button
                variant="inline-link"
                onClick={() => navigate(`/offers?merchant=${encodeURIComponent(m.name)}`)}
              >
                {m.name}
              </Button>
            ),
          },
          { id: 'offers', header: 'Published offers', cell: (m: MerchantRow) => m.offer_count },
          { id: 'banks', header: 'Banks', cell: (m: MerchantRow) => m.bank_count },
          {
            id: 'scopes',
            header: 'Location scopes',
            cell: (m: MerchantRow) => (m.observed_scopes.length ? m.observed_scopes.join(', ') : '—'),
          },
        ]}
        items={merchants}
        empty={
          <Box textAlign="center" color="inherit" padding={{ vertical: 'xxl' }}>
            No published merchants yet.
          </Box>
        }
        header={<Header variant="h2" counter={`(${merchants.length})`}>Merchants</Header>}
        variant="full-page"
        stickyHeader
      />
    </PageLayout>
  );
}
