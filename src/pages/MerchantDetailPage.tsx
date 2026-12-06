import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Box from '@cloudscape-design/components/box';
import Button from '@cloudscape-design/components/button';
import FormField from '@cloudscape-design/components/form-field';
import Input from '@cloudscape-design/components/input';
import Select from '@cloudscape-design/components/select';
import Table from '@cloudscape-design/components/table';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';

const STATUS_OPTIONS = [
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Hidden', value: 'HIDDEN' },
  { label: 'Merged', value: 'MERGED' },
];

export default function MerchantDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useApi(() => api.getMerchant(id), [id]);
  const [displayName, setDisplayName] = useState('');
  const [status, setStatus] = useState('DRAFT');
  const [alias, setAlias] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    setDisplayName(data.display_name);
    setStatus(data.status);
  }, [data]);

  const statusOption = useMemo(
    () => STATUS_OPTIONS.find((o) => o.value === status) ?? STATUS_OPTIONS[0],
    [status],
  );

  const save = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await api.updateMerchant(id, { display_name: displayName.trim(), status });
      setMessage('Saved');
      await refetch();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageLayout
      title={data?.display_name ?? 'Merchant'}
      description="Edit profile, logo, and aliases. Linking uses exact/normalized alias matches only."
      breadcrumbs={[
        { text: 'Merchants', href: '/merchants' },
        { text: data?.display_name ?? id, href: `/merchants/${id}` },
      ]}
      error={error}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button onClick={() => navigate('/merchants')}>Back</Button>
          <Button
            onClick={() =>
              navigate(`/offers?merchant=${encodeURIComponent(data?.display_name ?? '')}`)
            }
          >
            View offers
          </Button>
          <Button variant="primary" loading={busy} onClick={save}>Save</Button>
        </SpaceBetween>
      }
    >
      {loading && !data ? <Box>Loading…</Box> : null}
      {message ? <Box color="text-status-info" margin={{ bottom: 's' }}>{message}</Box> : null}
      {data ? (
        <SpaceBetween size="l">
          <SpaceBetween direction="horizontal" size="l">
            <Box>
              {data.logo_url ? (
                <img src={data.logo_url} alt="" width={96} height={96} style={{ objectFit: 'contain' }} />
              ) : (
                <StatusIndicator type="stopped">No logo</StatusIndicator>
              )}
            </Box>
            <FormField label="Upload logo">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setBusy(true);
                  try {
                    await api.uploadMerchantLogo(id, file);
                    await refetch();
                  } catch (err) {
                    setMessage(err instanceof Error ? err.message : 'Upload failed');
                  } finally {
                    setBusy(false);
                    e.target.value = '';
                  }
                }}
              />
            </FormField>
          </SpaceBetween>

          <FormField label="Display name">
            <Input value={displayName} onChange={(e) => setDisplayName(e.detail.value)} />
          </FormField>
          <FormField label="Status">
            <Select
              selectedOption={statusOption}
              options={STATUS_OPTIONS}
              onChange={(e) => setStatus(e.detail.selectedOption.value ?? 'DRAFT')}
            />
          </FormField>
          <FormField label="Slug"><Box variant="code">{data.slug}</Box></FormField>
          <FormField label="Linked offers / banks">
            <Box>{data.offer_count ?? 0} offers · {data.bank_count ?? 0} banks</Box>
          </FormField>

          <Header variant="h2">Aliases</Header>
          <SpaceBetween direction="horizontal" size="s">
            <Input value={alias} onChange={(e) => setAlias(e.detail.value)} placeholder="Add alias" />
            <Button
              loading={busy}
              disabled={!alias.trim()}
              onClick={async () => {
                setBusy(true);
                try {
                  await api.addMerchantAlias(id, alias.trim());
                  setAlias('');
                  await refetch();
                } catch (err) {
                  setMessage(err instanceof Error ? err.message : 'Alias failed');
                } finally {
                  setBusy(false);
                }
              }}
            >
              Add alias
            </Button>
            <Button
              onClick={async () => {
                setBusy(true);
                try {
                  const result = await api.linkMerchantOffers();
                  setMessage(`Linked ${result.linked} offers (global rules)`);
                  await refetch();
                } catch (err) {
                  setMessage(err instanceof Error ? err.message : 'Link failed');
                } finally {
                  setBusy(false);
                }
              }}
            >
              Re-run link rules
            </Button>
          </SpaceBetween>
          <Table
            columnDefinitions={[
              { id: 'alias', header: 'Alias', cell: (a) => a.alias },
              { id: 'source', header: 'Source', cell: (a) => a.source },
              {
                id: 'actions',
                header: '',
                cell: (a) => (
                  <Button
                    onClick={async () => {
                      await api.removeMerchantAlias(id, a.id);
                      await refetch();
                    }}
                  >
                    Remove
                  </Button>
                ),
              },
            ]}
            items={data.aliases ?? []}
            empty={<Box padding="s">No aliases</Box>}
          />
        </SpaceBetween>
      ) : null}
    </PageLayout>
  );
}
