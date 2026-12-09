import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Box from '@cloudscape-design/components/box';
import Table from '@cloudscape-design/components/table';
import Button from '@cloudscape-design/components/button';
import Alert from '@cloudscape-design/components/alert';
import Container from '@cloudscape-design/components/container';
import ColumnLayout from '@cloudscape-design/components/column-layout';
import Badge from '@cloudscape-design/components/badge';
import Select from '@cloudscape-design/components/select';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import Modal from '@cloudscape-design/components/modal';
import FormField from '@cloudscape-design/components/form-field';
import Input from '@cloudscape-design/components/input';
import PageLayout from '../components/PageLayout';
import { api, type ApiOffer } from '../services/api';
import { useApi } from '../services/use-api';

function classifyLocation(rawLoc?: string | null, title?: string, merchant?: string | null): {
  type: 'ONLINE_ONLY' | 'NATIONWIDE' | 'AMBIGUOUS' | 'UNRESOLVED_SPECIFIC';
  badgeColor: 'blue' | 'green' | 'red' | 'grey';
  label: string;
  notes: string;
} {
  const text = `${rawLoc ?? ''} ${title ?? ''} ${merchant ?? ''}`.toLowerCase();

  const hasPhysicalClue =
    /\b(?:hotel|resort|villa|restaurant|café|cafe|hospital|showroom|kandy|colombo|galle|mirissa|dambulla|negombo|jaffna|udawalawa)\b/i.test(text);

  const hasWebsiteDomain =
    /(?:https?:\/\/|www\.)(?!(?:hnb|dfcc|sampath|combank|boc|nsb|seylan|peoplesbank|pabcbank|ndbbank|visa|mastercard)\.)[a-z0-9.-]+\.(?:lk|com|co|net|org|io)/i.test(text) ||
    /^[a-z0-9][a-z0-9-]*\.(?:lk|com|co|io)$/i.test((merchant ?? '').trim());

  const isExplicitOnline =
    /\b(?:online\s+(?:only|deals?|offers?|shopping|store|estore)|valid\s+(?:only\s+)?online|website\s+only|daraz|uber\s*eats|pickme|promo\s*code|e-?store)\b/i.test(text) ||
    hasWebsiteDomain ||
    (/\b(?:mobile\s+app|online)\b/i.test(text) && !hasPhysicalClue);

  if (isExplicitOnline && !hasPhysicalClue) {
    return {
      type: 'ONLINE_ONLY',
      badgeColor: 'blue',
      label: 'Online-Only',
      notes: 'Website/digital offer — mark ONLINE (no coordinates needed).',
    };
  }

  if (text.includes('islandwide') || text.includes('nationwide') || text.includes('all outlets') || text.includes('all branches')) {
    return {
      type: 'NATIONWIDE',
      badgeColor: 'green',
      label: 'Nationwide',
      notes: 'Applies across all Sri Lankan outlets — mark NATIONWIDE.',
    };
  }

  if (text.includes('selected outlet') || text.includes('selected branch') || text.includes('participating') || text.includes('selected colombo')) {
    return {
      type: 'AMBIGUOUS',
      badgeColor: 'red',
      label: 'Ambiguous / Selected Outlets',
      notes: 'Mark SELECTED_OUTLETS — never invent coordinates.',
    };
  }

  return {
    type: 'UNRESOLVED_SPECIFIC',
    badgeColor: 'grey',
    label: 'Unresolved Specific',
    notes: 'Specific location unmapped — set coordinates manually or trigger geocode.',
  };
}

const TYPE_FILTER_OPTIONS = [
  { label: 'All Unresolved Locations', value: '' },
  { label: 'Online-Only candidates', value: 'ONLINE_ONLY' },
  { label: 'Nationwide candidates', value: 'NATIONWIDE' },
  { label: 'Ambiguous / Selected Outlets', value: 'AMBIGUOUS' },
  { label: 'Unresolved Specific', value: 'UNRESOLVED_SPECIFIC' },
];

const SCOPE_OPTIONS = [
  { label: 'ONLINE (website / app only — clears pins)', value: 'ONLINE' },
  { label: 'NATIONWIDE (all Sri Lanka outlets — clears pins)', value: 'NATIONWIDE' },
  { label: 'SELECTED_OUTLETS (participating only — clears pins)', value: 'SELECTED_OUTLETS' },
  { label: 'DISTRICT_REGION (city/district area)', value: 'DISTRICT_REGION' },
  { label: 'EXPLICIT_BRANCH (specific verified branch)', value: 'EXPLICIT_BRANCH' },
  { label: 'UNRESOLVED (location unknown — clears pins)', value: 'UNRESOLVED' },
];

export default function GeoUnresolvedPage() {
  const navigate = useNavigate();
  const [typeFilter, setTypeFilter] = useState(TYPE_FILTER_OPTIONS[0]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [backfilling, setBackfilling] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Edit scope / manual pin modal state
  const [editOffer, setEditOffer] = useState<ApiOffer | null>(null);
  const [editScope, setEditScope] = useState(SCOPE_OPTIONS[0]);
  const [editLocation, setEditLocation] = useState('');
  const [editLat, setEditLat] = useState('');
  const [editLng, setEditLng] = useState('');
  const [editBranchName, setEditBranchName] = useState('');
  const [savingModal, setSavingModal] = useState(false);

  const { data, loading, error, refetch } = useApi(
    () => api.offers({ geoStatus: 'unresolved,quota_blocked', limit: 300, offset: 0 }),
    []
  );

  const offers = useMemo(() => data?.items ?? [], [data?.items]);
  const apiTotal = data?.total ?? 0;

  const unresolvedOffers = useMemo(() => {
    const skipScopes = new Set(['ONLINE', 'NATIONWIDE', 'SELECTED_OUTLETS']);
    return offers.filter(
      (o) =>
        !skipScopes.has(String(o.location_scope ?? '').toUpperCase()) &&
        (o.geo_status === 'unresolved' || o.geo_status === 'quota_blocked')
    );
  }, [offers]);

  const classified = useMemo(() => {
    return unresolvedOffers.map(o => ({
      offer: o,
      classification: classifyLocation(o.merchant_location, o.title, o.merchant_name),
    }));
  }, [unresolvedOffers]);

  const filtered = useMemo(() => {
    if (!typeFilter.value) return classified;
    return classified.filter(c => c.classification.type === typeFilter.value);
  }, [classified, typeFilter.value]);

  const counts = useMemo(() => {
    let ambiguous = 0, specific = 0, online = 0, nationwide = 0;
    for (const c of classified) {
      if (c.classification.type === 'AMBIGUOUS') ambiguous++;
      else if (c.classification.type === 'UNRESOLVED_SPECIFIC') specific++;
      else if (c.classification.type === 'ONLINE_ONLY') online++;
      else if (c.classification.type === 'NATIONWIDE') nationwide++;
    }
    return { ambiguous, specific, online, nationwide };
  }, [classified]);

  async function quickSetScope(offer: ApiOffer, scope: 'ONLINE' | 'NATIONWIDE' | 'SELECTED_OUTLETS') {
    setBusyId(offer.id);
    setActionError(null);
    setFeedback(null);
    try {
      await api.updateOfferLocationScope(offer.id, { locationScope: scope, clearPins: true });
      setFeedback(`Updated "${offer.title}" → ${scope} (pins cleared)`);
      await refetch();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  }

  function openEditModal(offer: ApiOffer) {
    setEditOffer(offer);
    const current = SCOPE_OPTIONS.find(s => s.value === (offer.location_scope ?? 'UNRESOLVED')) ?? SCOPE_OPTIONS[4];
    setEditScope(current);
    setEditLocation(offer.merchant_location ?? '');
    setEditLat('');
    setEditLng('');
    setEditBranchName(offer.merchant_name ?? '');
  }

  async function saveEditModal() {
    if (!editOffer) return;
    setSavingModal(true);
    setActionError(null);
    setFeedback(null);
    try {
      const hasCoords = editLat.trim() !== '' && editLng.trim() !== '';
      await api.updateOfferLocationScope(editOffer.id, {
        locationScope: editScope.value,
        merchantLocation: editLocation.trim() || null,
        lat: hasCoords ? Number(editLat) : null,
        lng: hasCoords ? Number(editLng) : null,
        branchName: editBranchName.trim() || null,
        branchAddress: editLocation.trim() || null,
      });
      setFeedback(`Updated location scope for "${editOffer.title}" → ${editScope.value}`);
      setEditOffer(null);
      await refetch();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingModal(false);
    }
  }

  async function handleBackfill() {
    setBackfilling(true);
    setActionError(null);
    setFeedback(null);
    try {
      const res = await api.geoBackfill();
      setFeedback(res.message);
      await refetch();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    } finally {
      setBackfilling(false);
    }
  }

  const isPinnableEdit = editScope.value === 'EXPLICIT_BRANCH' || editScope.value === 'DISTRICT_REGION';

  return (
    <PageLayout
      title="Unresolved Geographic Locations"
      description="Resolve offers with geo_status unresolved or quota_blocked — mark ONLINE/NATIONWIDE/SELECTED_OUTLETS or set a verified pin"
      counter={loading ? undefined : `(${unresolvedOffers.length})`}
      breadcrumbs={[
        { text: 'Geo map', href: '/geo-map' },
        { text: 'Unresolved locations', href: '/geo-unresolved' },
      ]}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button onClick={refetch}>Refresh</Button>
          <Button onClick={handleBackfill} loading={backfilling}>Backfill PostGIS</Button>
          <Button onClick={() => navigate('/geo-map')}>Open Geo Map</Button>
        </SpaceBetween>
      }
      error={error}
    >
      {feedback && <Alert type="success" dismissible onDismiss={() => setFeedback(null)}>{feedback}</Alert>}
      {actionError && <Alert type="error" dismissible onDismiss={() => setActionError(null)}>{actionError}</Alert>}

      {apiTotal > 300 && !loading && (
        <Alert type="warning">
          Showing up to 300 of {apiTotal} geo-issue offers.
        </Alert>
      )}

      <Container header={<Header variant="h2">Resolution Breakdown</Header>}>
        <ColumnLayout columns={4} variant="text-grid">
          <div>
            <Box variant="awsui-key-label">Online-Only candidates</Box>
            <Box variant="awsui-value-large">{counts.online}</Box>
          </div>
          <div>
            <Box variant="awsui-key-label">Nationwide candidates</Box>
            <Box variant="awsui-value-large">{counts.nationwide}</Box>
          </div>
          <div>
            <Box variant="awsui-key-label">Ambiguous / Selected Outlets</Box>
            <StatusIndicator type={counts.ambiguous > 0 ? 'warning' : 'success'}>
              {counts.ambiguous} offers
            </StatusIndicator>
          </div>
          <div>
            <Box variant="awsui-key-label">Unresolved Specific</Box>
            <Box variant="awsui-value-large">{counts.specific}</Box>
          </div>
        </ColumnLayout>
      </Container>

      <Select
        selectedOption={typeFilter}
        onChange={e => setTypeFilter(e.detail.selectedOption as typeof typeFilter)}
        options={TYPE_FILTER_OPTIONS}
      />

      <Table
        loading={loading}
        loadingText="Loading unresolved locations..."
        header={<Header variant="h2" counter={`(${filtered.length})`}>Location Queue</Header>}
        columnDefinitions={[
          {
            id: 'bank',
            header: 'Bank',
            width: 90,
            cell: item => <Badge color="blue">{item.offer.bank.toUpperCase()}</Badge>,
          },
          {
            id: 'classification',
            header: 'Suggested Scope',
            width: 170,
            cell: item => <Badge color={item.classification.badgeColor}>{item.classification.label}</Badge>,
          },
          {
            id: 'title',
            header: 'Offer',
            cell: item => (
              <SpaceBetween size="xxs">
                <Button variant="inline-link" onClick={() => navigate(`/offers/${item.offer.id}/review`)}>
                  {item.offer.title}
                </Button>
                <Box fontSize="body-s" color="text-body-secondary">
                  {item.offer.merchant_name ?? '—'} · {item.offer.merchant_location || '(no location text)'}
                </Box>
              </SpaceBetween>
            ),
          },
          {
            id: 'geo_status',
            header: 'Geo status',
            width: 110,
            cell: item => item.offer.geo_status ?? '—',
          },
          {
            id: 'actions',
            header: 'Quick Fix',
            width: 320,
            cell: item => (
              <SpaceBetween direction="horizontal" size="xxs">
                <Button
                  loading={busyId === item.offer.id}
                  onClick={() => quickSetScope(item.offer, 'ONLINE')}
                >
                  Online
                </Button>
                <Button
                  loading={busyId === item.offer.id}
                  onClick={() => quickSetScope(item.offer, 'NATIONWIDE')}
                >
                  Nationwide
                </Button>
                <Button onClick={() => openEditModal(item.offer)}>
                  Set pin / scope
                </Button>
              </SpaceBetween>
            ),
          },
        ]}
        items={filtered}
        empty={
          <Box textAlign="center" color="inherit" padding={{ vertical: 'xxl' }}>
            No unresolved location offers match the selected scope filter.
          </Box>
        }
        variant="full-page"
        stickyHeader
      />

      <Modal
        visible={Boolean(editOffer)}
        onDismiss={() => setEditOffer(null)}
        header={`Update location — ${editOffer?.title ?? ''}`}
        footer={
          <Box float="right">
            <SpaceBetween direction="horizontal" size="xs">
              <Button variant="link" onClick={() => setEditOffer(null)}>Cancel</Button>
              <Button variant="primary" loading={savingModal} onClick={saveEditModal}>Save location</Button>
            </SpaceBetween>
          </Box>
        }
      >
        <SpaceBetween size="m">
          <FormField label="Location scope">
            <Select
              selectedOption={editScope}
              onChange={e => setEditScope(e.detail.selectedOption as typeof editScope)}
              options={SCOPE_OPTIONS}
            />
          </FormField>
          <FormField label="Merchant location / address text (optional)">
            <Input value={editLocation} onChange={e => setEditLocation(e.detail.value)} placeholder="e.g. 139 Main Street, Galle" />
          </FormField>
          {isPinnableEdit && (
            <>
              <FormField label="Branch name (optional)">
                <Input value={editBranchName} onChange={e => setEditBranchName(e.detail.value)} placeholder="e.g. Galle Branch" />
              </FormField>
              <ColumnLayout columns={2}>
                <FormField label="Latitude (optional, e.g. 6.9271)">
                  <Input value={editLat} onChange={e => setEditLat(e.detail.value)} placeholder="6.9271" />
                </FormField>
                <FormField label="Longitude (optional, e.g. 79.8612)">
                  <Input value={editLng} onChange={e => setEditLng(e.detail.value)} placeholder="79.8612" />
                </FormField>
              </ColumnLayout>
            </>
          )}
        </SpaceBetween>
      </Modal>
    </PageLayout>
  );
}
