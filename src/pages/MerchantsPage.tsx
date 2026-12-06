import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Box from '@cloudscape-design/components/box';
import Table from '@cloudscape-design/components/table';
import TextFilter from '@cloudscape-design/components/text-filter';
import Button from '@cloudscape-design/components/button';
import Select from '@cloudscape-design/components/select';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import Modal from '@cloudscape-design/components/modal';
import FormField from '@cloudscape-design/components/form-field';
import Input from '@cloudscape-design/components/input';
import Tabs from '@cloudscape-design/components/tabs';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, type ApiMerchant } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';

const STATUS_OPTIONS = [
  { label: 'All statuses', value: '' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Hidden', value: 'HIDDEN' },
  { label: 'Merged', value: 'MERGED' },
];

function statusIndicator(status: ApiMerchant['status']) {
  if (status === 'ACTIVE') return <StatusIndicator type="success">Active</StatusIndicator>;
  if (status === 'DRAFT') return <StatusIndicator type="pending">Draft</StatusIndicator>;
  if (status === 'HIDDEN') return <StatusIndicator type="stopped">Hidden</StatusIndicator>;
  return <StatusIndicator type="info">Merged</StatusIndicator>;
}

export default function MerchantsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');

  const { data, loading, error, refetch } = useApi(
    () => api.merchants({ status: status || undefined, q: search || undefined, limit: 200 }),
    [status],
  );
  const unlinked = useApi(() => api.unlinkedMerchants(100), []);
  const bankLogos = useApi(() => api.bankLogos(), []);

  const merchants = useMemo(() => {
    const items = data?.items ?? [];
    if (!search) return items;
    const q = search.toLowerCase();
    return items.filter(
      (m) =>
        m.display_name.toLowerCase().includes(q) ||
        m.slug.toLowerCase().includes(q) ||
        (m.aliases ?? []).some((a) => a.alias.toLowerCase().includes(q)),
    );
  }, [data, search]);

  const statusOption = STATUS_OPTIONS.find((o) => o.value === status) ?? STATUS_OPTIONS[0];

  const runSeed = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const seeded = await api.seedMerchants();
      const linked = await api.linkMerchantOffers();
      setMessage(
        `Seeded catalog=${seeded.catalogMerchants}, drafts=${seeded.draftFromNames}, aliases≈${seeded.aliasesAdded}; linked ${linked.linked} offers`,
      );
      await refetch();
      await unlinked.refetch();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Seed failed');
    } finally {
      setBusy(false);
    }
  };

  const create = async () => {
    setBusy(true);
    try {
      const created = await api.createMerchant({ display_name: newName.trim(), status: 'DRAFT' });
      setCreateOpen(false);
      setNewName('');
      navigate(`/merchants/${created.id}`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageLayout
      title="Merchants"
      description="Shop/brand entities (not banks). Logos appear on offer cards, search, and maps."
      counter={loading ? undefined : `(${data?.total ?? merchants.length})`}
      breadcrumbs={[{ text: 'Merchants', href: '/merchants' }]}
      error={error}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button iconName="refresh" onClick={refetch} disabled={busy}>Refresh</Button>
          <Button onClick={runSeed} loading={busy}>Seed + link offers</Button>
          <Button variant="primary" onClick={() => setCreateOpen(true)}>Create merchant</Button>
        </SpaceBetween>
      }
    >
      {message ? (
        <Box color="text-status-info" margin={{ bottom: 's' }}>{message}</Box>
      ) : null}

      <Tabs
        tabs={[
          {
            id: 'entities',
            label: 'Merchants',
            content: (
              <SpaceBetween size="m">
                <SpaceBetween direction="horizontal" size="s">
                  <TextFilter
                    filteringText={search}
                    filteringPlaceholder="Filter merchants"
                    onChange={(e) => setSearch(e.detail.filteringText)}
                  />
                  <Select
                    selectedOption={statusOption}
                    options={STATUS_OPTIONS}
                    onChange={(e) => setStatus(e.detail.selectedOption.value ?? '')}
                  />
                </SpaceBetween>
                <Table
                  loading={loading}
                  loadingText="Loading merchants"
                  columnDefinitions={[
                    {
                      id: 'logo',
                      header: 'Logo',
                      width: 72,
                      cell: (m: ApiMerchant) =>
                        m.logo_url ? (
                          <img src={m.logo_url} alt="" width={32} height={32} style={{ objectFit: 'contain' }} />
                        ) : (
                          '—'
                        ),
                    },
                    {
                      id: 'name',
                      header: 'Merchant',
                      cell: (m: ApiMerchant) => (
                        <Button variant="inline-link" onClick={() => navigate(`/merchants/${m.id}`)}>
                          {m.display_name}
                        </Button>
                      ),
                    },
                    { id: 'status', header: 'Status', cell: (m: ApiMerchant) => statusIndicator(m.status) },
                    { id: 'offers', header: 'Offers', cell: (m: ApiMerchant) => m.offer_count ?? 0 },
                    { id: 'banks', header: 'Banks', cell: (m: ApiMerchant) => m.bank_count ?? 0 },
                    { id: 'slug', header: 'Slug', cell: (m: ApiMerchant) => m.slug },
                  ]}
                  items={merchants}
                  empty={
                    <Box textAlign="center" color="inherit" padding={{ vertical: 'xxl' }}>
                      No merchants yet. Run Seed + link offers, or create one.
                    </Box>
                  }
                  header={<Header variant="h2" counter={`(${merchants.length})`}>Merchant entities</Header>}
                  variant="full-page"
                  stickyHeader
                />
              </SpaceBetween>
            ),
          },
          {
            id: 'unlinked',
            label: `Unlinked (${unlinked.data?.items.length ?? 0})`,
            content: (
              <Table
                loading={unlinked.loading}
                columnDefinitions={[
                  { id: 'name', header: 'Name on offers', cell: (r) => r.name },
                  { id: 'offers', header: 'Offers', cell: (r) => r.offer_count },
                  { id: 'banks', header: 'Banks', cell: (r) => r.sample_banks?.join(', ') ?? r.bank_count },
                  {
                    id: 'action',
                    header: '',
                    cell: (r) => (
                      <Button
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const created = await api.createMerchant({
                              display_name: r.name,
                              status: 'DRAFT',
                            });
                            await api.linkMerchantOffers();
                            navigate(`/merchants/${created.id}`);
                          } catch (err) {
                            setMessage(err instanceof Error ? err.message : 'Failed');
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Create + link
                      </Button>
                    ),
                  },
                ]}
                items={unlinked.data?.items ?? []}
                empty={<Box padding="l">All published merchant names are linked.</Box>}
                header={<Header variant="h2">Unlinked published names</Header>}
              />
            ),
          },
          {
            id: 'banks',
            label: 'Bank logos',
            content: (
              <Table
                loading={bankLogos.loading}
                columnDefinitions={[
                  {
                    id: 'logo',
                    header: 'Logo',
                    width: 72,
                    cell: (b) =>
                      b.logo_url ? (
                        <img src={b.logo_url} alt="" width={32} height={32} style={{ objectFit: 'contain' }} />
                      ) : (
                        '—'
                      ),
                  },
                  { id: 'code', header: 'Code', cell: (b) => b.code },
                  { id: 'name', header: 'Bank', cell: (b) => b.name },
                  {
                    id: 'upload',
                    header: 'Upload',
                    cell: (b) => (
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setBusy(true);
                          try {
                            await api.uploadBankLogo(b.code, file);
                            await bankLogos.refetch();
                          } catch (err) {
                            setMessage(err instanceof Error ? err.message : 'Upload failed');
                          } finally {
                            setBusy(false);
                            e.target.value = '';
                          }
                        }}
                      />
                    ),
                  },
                ]}
                items={bankLogos.data?.items ?? []}
                header={<Header variant="h2">Bank logos (card badge fallback)</Header>}
              />
            ),
          },
        ]}
      />

      <Modal
        visible={createOpen}
        onDismiss={() => setCreateOpen(false)}
        header="Create merchant"
        footer={
          <Box float="right">
            <SpaceBetween direction="horizontal" size="xs">
              <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button variant="primary" loading={busy} onClick={create} disabled={!newName.trim()}>
                Create
              </Button>
            </SpaceBetween>
          </Box>
        }
      >
        <FormField label="Display name">
          <Input value={newName} onChange={(e) => setNewName(e.detail.value)} />
        </FormField>
      </Modal>
    </PageLayout>
  );
}
