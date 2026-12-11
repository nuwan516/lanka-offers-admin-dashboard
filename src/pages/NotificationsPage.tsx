import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Box from '@cloudscape-design/components/box';
import Table from '@cloudscape-design/components/table';
import Button from '@cloudscape-design/components/button';
import Modal from '@cloudscape-design/components/modal';
import FormField from '@cloudscape-design/components/form-field';
import Input from '@cloudscape-design/components/input';
import Textarea from '@cloudscape-design/components/textarea';
import Select from '@cloudscape-design/components/select';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import Badge from '@cloudscape-design/components/badge';
import ColumnLayout from '@cloudscape-design/components/column-layout';
import Container from '@cloudscape-design/components/container';
import SegmentedControl from '@cloudscape-design/components/segmented-control';
import Spinner from '@cloudscape-design/components/spinner';
import { api, type ApiOffer, type ApiPushNotification } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';

const AUDIENCE_OPTIONS = [
  { label: 'All users', value: 'all' },
  { label: 'Specific banks', value: 'banks' },
  { label: 'Categories', value: 'categories' },
];

type PreviewPlatform = 'ios' | 'android' | 'web' | 'inbox';

type TemplateKey = 'deal' | 'flash' | 'weekend' | 'bank';

const TEMPLATES: Array<{ key: TemplateKey; label: string; description: string }> = [
  { key: 'deal', label: 'Offer Spotlight', description: 'Clean deal summary with discount & expiry' },
  { key: 'flash', label: 'Flash Deal', description: 'Urgent limited-time drop' },
  { key: 'weekend', label: 'Weekend Pick', description: 'Curated weekend dining / shopping pick' },
  { key: 'bank', label: 'Bank Exclusive', description: 'Cardholder-focused alert' },
];

const emptyForm = {
  title: '',
  body: '',
  imageUrl: '',
  deepLink: '',
  audienceType: 'all',
  audienceValues: '',
  scheduledAt: '',
};

function statusType(status: string): 'success' | 'pending' | 'error' | 'stopped' | 'in-progress' {
  if (status === 'sent') return 'success';
  if (status === 'failed') return 'error';
  if (status === 'sending') return 'in-progress';
  if (status === 'scheduled') return 'pending';
  return 'stopped';
}

function extractOfferImageUrl(offer: ApiOffer): string {
  const raw = offer.raw_offer as Record<string, unknown> | undefined;
  if (!raw) return '';
  const direct = raw.image_url ?? raw.imageUrl;
  if (typeof direct === 'string' && direct.startsWith('http')) return direct;
  const images = raw.images as Record<string, unknown> | undefined;
  if (images) {
    const logo = images.logo as Record<string, unknown> | undefined;
    if (typeof logo?.url === 'string' && logo.url.startsWith('http')) return logo.url;
    const arr = images.images as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(arr) && typeof arr[0]?.url === 'string' && arr[0].url.startsWith('http')) {
      return arr[0].url;
    }
  }
  const merchant = raw.merchant as Record<string, unknown> | undefined;
  const mLogo = merchant?.logo as Record<string, unknown> | undefined;
  if (typeof mLogo?.url === 'string' && mLogo.url.startsWith('http')) return mLogo.url;
  return '';
}

function formatShortDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

function buildCopyFromOffer(offer: ApiOffer, template: TemplateKey): { title: string; body: string } {
  const bank = offer.bank.toUpperCase();
  const merchant = offer.merchant_name?.trim() || offer.title;
  const pct = offer.discount_percentage ? `${offer.discount_percentage.replace(/%$/, '')}% off` : 'Special offer';
  const card = offer.card_type?.trim() || `${bank} Cards`;
  const until = formatShortDate(offer.valid_to);
  const validPart = until ? `Valid until ${until}. ` : '';

  switch (template) {
    case 'flash':
      return {
        title: `Flash Deal: ${pct} at ${merchant}`,
        body: `Don't miss out with your ${bank} ${card}. ${validPart}Tap to view full offer details.`,
      };
    case 'weekend':
      return {
        title: `Weekend Pick: ${pct} at ${merchant}`,
        body: `Enjoy ${pct} with ${bank} ${card}. ${validPart}Tap to explore terms & outlets.`,
      };
    case 'bank':
      return {
        title: `${bank} Cardholders: ${pct} at ${merchant}`,
        body: `Exclusive for ${card}. ${validPart}Tap to view full offer & eligibility.`,
      };
    case 'deal':
    default:
      return {
        title: `${pct} at ${merchant} with ${bank}`,
        body: `${validPart}Available on ${card}. Tap to open the offer page.`,
      };
  }
}

function MultiPlatformPreview({
  title,
  body,
  imageUrl,
  deepLink,
}: {
  title: string;
  body: string;
  imageUrl?: string | null;
  deepLink?: string | null;
}) {
  const [platform, setPlatform] = useState<PreviewPlatform>('ios');
  const displayTitle = title.trim() || '25% off at Shangri-La with HNB';
  const displayBody = body.trim() || 'Valid until 31 Dec 2026. Available on HNB Credit Cards. Tap to open the offer page.';

  return (
    <SpaceBetween size="s">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <Header variant="h3">Live preview</Header>
        <SegmentedControl
          selectedId={platform}
          onChange={({ detail }) => setPlatform(detail.selectedId as PreviewPlatform)}
          options={[
            { id: 'ios', text: 'iOS' },
            { id: 'android', text: 'Android' },
            { id: 'web', text: 'Web' },
            { id: 'inbox', text: 'Inbox' },
          ]}
        />
      </div>

      {platform === 'ios' && (
        <div
          style={{
            maxWidth: 340,
            marginInline: 'auto',
            borderRadius: 34,
            border: '4px solid #1e293b',
            background: 'linear-gradient(160deg, #0f172a 0%, #3b1d2e 55%, #7c2d12 100%)',
            padding: '16px 14px 24px',
            boxShadow: '0 16px 40px rgba(15,23,42,0.35)',
          }}
        >
          <div style={{ width: 76, height: 18, borderRadius: 999, background: '#020617', margin: '0 auto 14px' }} />
          <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.9)', marginBottom: 16 }}>
            <div style={{ fontSize: 11, opacity: 0.85 }}>Friday, December 11</div>
            <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: -1, lineHeight: 1.05 }}>10:20</div>
          </div>
          <div
            style={{
              borderRadius: 18,
              background: 'rgba(255,255,255,0.94)',
              backdropFilter: 'blur(12px)',
              color: '#0f172a',
              padding: 12,
              boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 6,
                    background: 'linear-gradient(135deg, #d62828, #f77f00)',
                    color: '#fff',
                    fontSize: 11,
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  L
                </span>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>LANKA OFFERS</span>
              </div>
              <span style={{ fontSize: 11, color: '#64748b' }}>now</span>
            </div>
            <div style={{ fontWeight: 700, fontSize: 13.5, lineHeight: 1.3 }}>{displayTitle}</div>
            <div style={{ fontSize: 12.5, marginTop: 3, color: '#334155', lineHeight: 1.38 }}>{displayBody}</div>
            {imageUrl ? (
              <img
                src={imageUrl}
                alt=""
                style={{
                  display: 'block',
                  width: '100%',
                  marginTop: 10,
                  borderRadius: 12,
                  objectFit: 'cover',
                  maxHeight: 145,
                }}
              />
            ) : null}
          </div>
        </div>
      )}

      {platform === 'android' && (
        <div
          style={{
            maxWidth: 360,
            marginInline: 'auto',
            borderRadius: 24,
            background: '#111827',
            padding: 16,
            boxShadow: '0 12px 32px rgba(0,0,0,0.28)',
          }}
        >
          <div style={{ borderRadius: 20, background: '#f8fafc', color: '#0f172a', padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#64748b', marginBottom: 6 }}>
              <span
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: 999,
                  background: '#d62828',
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                L
              </span>
              <strong style={{ color: '#334155' }}>Lanka Offers</strong>
              <span>• now</span>
            </div>
            <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.3 }}>{displayTitle}</div>
            <div style={{ fontSize: 13, marginTop: 4, color: '#475569', lineHeight: 1.4 }}>{displayBody}</div>
            {imageUrl ? (
              <img
                src={imageUrl}
                alt=""
                style={{
                  display: 'block',
                  width: '100%',
                  marginTop: 10,
                  borderRadius: 12,
                  objectFit: 'cover',
                  maxHeight: 150,
                }}
              />
            ) : null}
            {deepLink ? (
              <div style={{ marginTop: 10, fontSize: 12, fontWeight: 700, color: '#d62828' }}>
                View Offer →
              </div>
            ) : null}
          </div>
        </div>
      )}

      {platform === 'web' && (
        <div
          style={{
            maxWidth: 380,
            marginInline: 'auto',
            borderRadius: 16,
            border: '1px solid #e2e8f0',
            background: '#ffffff',
            color: '#0f172a',
            overflow: 'hidden',
            boxShadow: '0 12px 30px rgba(15,23,42,0.14)',
          }}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt=""
              style={{ display: 'block', width: '100%', maxHeight: 145, objectFit: 'cover' }}
            />
          ) : null}
          <div style={{ padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#d62828' }}>lankaoffers.lk</span>
              <span style={{ fontSize: 11, color: '#94a3b8' }}>Just now</span>
            </div>
            <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.35 }}>{displayTitle}</div>
            <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4, lineHeight: 1.4 }}>{displayBody}</div>
          </div>
        </div>
      )}

      {platform === 'inbox' && (
        <div
          style={{
            maxWidth: 380,
            marginInline: 'auto',
            borderRadius: 18,
            border: '1px solid rgba(214,40,40,0.25)',
            background: 'linear-gradient(135deg, #fff5f5 0%, #ffffff 70%)',
            padding: 14,
            boxShadow: '0 6px 20px rgba(15,23,42,0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span
              style={{
                borderRadius: 999,
                background: '#fee2e2',
                color: '#b91c1c',
                fontSize: 10,
                fontWeight: 700,
                padding: '2px 8px',
                textTransform: 'uppercase',
              }}
            >
              Offer Alert
            </span>
            <span style={{ width: 8, height: 8, borderRadius: 999, background: '#dc2626' }} />
            <span style={{ marginLeft: 'auto', fontSize: 11, color: '#64748b' }}>Just now</span>
          </div>
          {imageUrl ? (
            <img
              src={imageUrl}
              alt=""
              style={{
                display: 'block',
                width: '100%',
                maxHeight: 140,
                objectFit: 'cover',
                borderRadius: 12,
                marginBottom: 10,
              }}
            />
          ) : null}
          <div style={{ fontWeight: 700, fontSize: 14.5, color: '#0f172a', lineHeight: 1.35 }}>{displayTitle}</div>
          <div style={{ fontSize: 13, color: '#475569', marginTop: 4, lineHeight: 1.42 }}>{displayBody}</div>
          {deepLink ? (
            <div style={{ marginTop: 10 }}>
              <span
                style={{
                  display: 'inline-block',
                  borderRadius: 999,
                  background: '#d62828',
                  color: '#fff',
                  fontSize: 11.5,
                  fontWeight: 700,
                  padding: '5px 12px',
                }}
              >
                View Offer →
              </span>
            </div>
          ) : null}
        </div>
      )}

      {deepLink ? (
        <Box textAlign="center" fontSize="body-s" color="text-body-secondary">
          Opens: <code>{deepLink}</code>
        </Box>
      ) : null}
    </SpaceBetween>
  );
}

export default function NotificationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, loading, error, refetch } = useApi(() => api.notifications({ limit: 100 }), []);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ApiPushNotification | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<ApiPushNotification | null>(null);

  // Offer picker state
  const [offerQuery, setOfferQuery] = useState('');
  const [offerResults, setOfferResults] = useState<ApiOffer[]>([]);
  const [searchingOffers, setSearchingOffers] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState<ApiOffer | null>(null);
  const [activeTemplate, setActiveTemplate] = useState<TemplateKey>('deal');

  const items = data?.items ?? [];

  const stats = useMemo(() => {
    const sent = items.filter((n) => n.status === 'sent').length;
    const scheduled = items.filter((n) => n.status === 'scheduled').length;
    const drafts = items.filter((n) => n.status === 'draft').length;
    const offerLinked = items.filter((n) => Boolean(n.deepLink?.match(/^\/offers?\//i))).length;
    return { sent, scheduled, drafts, offerLinked };
  }, [items]);

  const audienceOption = useMemo(
    () => AUDIENCE_OPTIONS.find((o) => o.value === form.audienceType) ?? AUDIENCE_OPTIONS[0],
    [form.audienceType]
  );

  const applyOfferToForm = useCallback((offer: ApiOffer, template: TemplateKey = 'deal') => {
    setSelectedOffer(offer);
    setActiveTemplate(template);
    const copy = buildCopyFromOffer(offer, template);
    const img = extractOfferImageUrl(offer);
    setForm((prev) => ({
      ...prev,
      title: copy.title,
      body: copy.body,
      deepLink: `/offers/${offer.id}`,
      imageUrl: img || prev.imageUrl,
    }));
  }, []);

  // Support `/notifications?offerId=<uuid>` shortcut from OffersPage
  useEffect(() => {
    const offerId = searchParams.get('offerId');
    if (!offerId) return;
    let active = true;
    api
      .offer(offerId)
      .then((offer) => {
        if (!active) return;
        setEditing(null);
        setFormError(null);
        setModalOpen(true);
        applyOfferToForm(offer, 'deal');
        setSearchParams({}, { replace: true });
      })
      .catch(() => {
        if (active) setSearchParams({}, { replace: true });
      });
    return () => {
      active = false;
    };
  }, [searchParams, setSearchParams, applyOfferToForm]);

  // Live offer search when composer is open
  useEffect(() => {
    if (!modalOpen) return;
    const handle = window.setTimeout(() => {
      setSearchingOffers(true);
      api
        .offers({ status: 'PUBLISHED', search: offerQuery.trim() || undefined, limit: 8 })
        .then((res) => setOfferResults(res.items))
        .catch(() => setOfferResults([]))
        .finally(() => setSearchingOffers(false));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [modalOpen, offerQuery]);

  const openCreate = () => {
    setEditing(null);
    setSelectedOffer(null);
    setOfferQuery('');
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (n: ApiPushNotification) => {
    setEditing(n);
    setSelectedOffer(null);
    setForm({
      title: n.title,
      body: n.body,
      imageUrl: n.imageUrl ?? '',
      deepLink: n.deepLink ?? '',
      audienceType: n.audienceType,
      audienceValues: n.audienceValues.join(', '),
      scheduledAt: n.scheduledAt ? n.scheduledAt.slice(0, 16) : '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const buildPayload = () => {
    const audienceType = form.audienceType as 'all' | 'banks' | 'categories';
    const audienceValues =
      audienceType === 'all'
        ? []
        : form.audienceValues
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
    return {
      title: form.title.trim(),
      body: form.body.trim(),
      imageUrl: form.imageUrl.trim() || null,
      deepLink: form.deepLink.trim() || null,
      audienceType,
      audienceValues,
      status: form.scheduledAt ? ('scheduled' as const) : ('draft' as const),
      scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null,
    };
  };

  const saveDraft = async () => {
    setSaving(true);
    setFormError(null);
    try {
      const payload = buildPayload();
      if (!payload.title || !payload.body) throw new Error('Title and body are required');
      if (editing) await api.updateNotification(editing.id, payload);
      else await api.createNotification(payload);
      setModalOpen(false);
      setEditing(null);
      refetch();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const saveAndSend = async () => {
    setSaving(true);
    setFormError(null);
    try {
      const payload = buildPayload();
      if (!payload.title || !payload.body) throw new Error('Title and body are required');
      const row = editing
        ? await api.updateNotification(editing.id, { ...payload, status: 'draft', scheduledAt: null })
        : await api.createNotification({ ...payload, status: 'draft', scheduledAt: null });
      await api.sendNotification(row.id);
      setModalOpen(false);
      setEditing(null);
      refetch();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      const uploaded = await api.uploadNotificationImage(file);
      setForm((f) => ({ ...f, imageUrl: uploaded.imageUrl }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setUploading(false);
    }
  };

  const sendNow = async (n: ApiPushNotification) => {
    if (!window.confirm(`Send "${n.title}" now via FCM?`)) return;
    try {
      await api.sendNotification(n.id);
      refetch();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : String(err));
      refetch();
    }
  };

  const remove = async (n: ApiPushNotification) => {
    if (!window.confirm(`Delete notification "${n.title}"?`)) return;
    await api.deleteNotification(n.id);
    refetch();
  };

  const titleLen = form.title.trim().length;
  const bodyLen = form.body.trim().length;

  return (
    <PageLayout
      title="Push notifications"
      description="Pick any published offer or compose custom campaigns with rich images and direct offer deep links (iOS, Android & Web)"
      counter={loading ? undefined : `(${items.length})`}
      breadcrumbs={[{ text: 'Notifications', href: '/notifications' }]}
      error={error}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button iconName="refresh" onClick={refetch}>Refresh</Button>
          <Button variant="primary" iconName="add-plus" onClick={openCreate}>Compose offer notification</Button>
        </SpaceBetween>
      }
    >
      <SpaceBetween size="l">
        <Container>
          <ColumnLayout columns={4} variant="text-grid">
            <div>
              <Box variant="awsui-key-label">Sent campaigns</Box>
              <Box fontSize="display-l" fontWeight="bold">{stats.sent}</Box>
            </div>
            <div>
              <Box variant="awsui-key-label">Scheduled</Box>
              <Box fontSize="display-l" fontWeight="bold">{stats.scheduled}</Box>
            </div>
            <div>
              <Box variant="awsui-key-label">Drafts</Box>
              <Box fontSize="display-l" fontWeight="bold">{stats.drafts}</Box>
            </div>
            <div>
              <Box variant="awsui-key-label">Linked to offers</Box>
              <Box fontSize="display-l" fontWeight="bold">{stats.offerLinked}</Box>
            </div>
          </ColumnLayout>
        </Container>

        <Table
          loading={loading}
          loadingText="Loading notifications"
          columnDefinitions={[
            {
              id: 'title',
              header: 'Notification',
              cell: (n: ApiPushNotification) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {n.imageUrl ? (
                    <img
                      src={n.imageUrl}
                      alt=""
                      style={{ width: 40, height: 40, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }}
                    />
                  ) : null}
                  <div>
                    <div style={{ fontWeight: 600 }}>{n.title}</div>
                    <div style={{ fontSize: 12, color: '#64748b', maxWidth: 340, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {n.body}
                    </div>
                  </div>
                </div>
              ),
            },
            {
              id: 'deepLink',
              header: 'Target',
              cell: (n: ApiPushNotification) =>
                n.deepLink?.match(/^\/offers?\//i) ? (
                  <Badge color="blue">Offer page</Badge>
                ) : n.deepLink ? (
                  <code>{n.deepLink}</code>
                ) : (
                  '—'
                ),
            },
            {
              id: 'audience',
              header: 'Audience',
              cell: (n: ApiPushNotification) =>
                n.audienceType === 'all'
                  ? 'All users'
                  : `${n.audienceType}: ${n.audienceValues.join(', ')}`,
            },
            {
              id: 'status',
              header: 'Status',
              cell: (n: ApiPushNotification) => (
                <StatusIndicator type={statusType(n.status)}>{n.status}</StatusIndicator>
              ),
            },
            {
              id: 'sent',
              header: 'Sent / Scheduled',
              cell: (n: ApiPushNotification) =>
                (n.sentAt ?? n.scheduledAt)?.slice(0, 16).replace('T', ' ') ?? '—',
            },
            {
              id: 'actions',
              header: 'Actions',
              cell: (n: ApiPushNotification) => (
                <SpaceBetween direction="horizontal" size="xs">
                  <Button onClick={() => setPreview(n)}>Preview</Button>
                  {(n.status === 'draft' || n.status === 'scheduled' || n.status === 'failed') && (
                    <Button onClick={() => openEdit(n)}>Edit</Button>
                  )}
                  {(n.status === 'draft' || n.status === 'scheduled' || n.status === 'failed') && (
                    <Button variant="primary" onClick={() => void sendNow(n)}>Send</Button>
                  )}
                  <Button onClick={() => void remove(n)}>Delete</Button>
                </SpaceBetween>
              ),
            },
          ]}
          items={items}
          empty={
            <Box textAlign="center" color="inherit" padding={{ vertical: 'xxl' }}>
              No notifications yet. Click &ldquo;Compose offer notification&rdquo; to send your first deal alert.
            </Box>
          }
          header={<Header variant="h2" counter={`(${items.length})`}>Campaign history</Header>}
          variant="container"
          stickyHeader
        />
      </SpaceBetween>

      <Modal
        visible={modalOpen}
        onDismiss={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        header={editing ? 'Edit notification' : 'Offer Notification Studio'}
        size="max"
        footer={
          <Box float="right">
            <SpaceBetween direction="horizontal" size="xs">
              <Button
                onClick={() => {
                  setModalOpen(false);
                  setEditing(null);
                }}
              >
                Cancel
              </Button>
              <Button loading={saving} onClick={() => void saveDraft()}>
                {form.scheduledAt ? 'Schedule' : 'Save draft'}
              </Button>
              <Button variant="primary" loading={saving} onClick={() => void saveAndSend()}>
                Send now via FCM
              </Button>
            </SpaceBetween>
          </Box>
        }
      >
        <ColumnLayout columns={2} borders="vertical">
          <SpaceBetween size="m">
            {formError && <Box color="text-status-error">{formError}</Box>}

            <Container
              header={
                <Header
                  variant="h3"
                  description="Select a published offer to auto-fill title, body, image, and deep link"
                >
                  Link an offer (optional)
                </Header>
              }
            >
              <SpaceBetween size="xs">
                <Input
                  type="search"
                  placeholder="Search published offers by merchant, title, or bank…"
                  value={offerQuery}
                  onChange={(e) => setOfferQuery(e.detail.value)}
                />
                {searchingOffers ? (
                  <Box padding="xs"><Spinner /> Searching published offers…</Box>
                ) : (
                  <div style={{ maxHeight: 185, overflowY: 'auto', display: 'grid', gap: 6 }}>
                    {offerResults.map((offer) => {
                      const img = extractOfferImageUrl(offer);
                      const isSelected = selectedOffer?.id === offer.id;
                      return (
                        <button
                          key={offer.id}
                          type="button"
                          onClick={() => applyOfferToForm(offer, activeTemplate)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            textAlign: 'left',
                            padding: '8px 10px',
                            borderRadius: 10,
                            border: isSelected ? '2px solid #0972d3' : '1px solid #d5dbdb',
                            background: isSelected ? '#f2f8fd' : '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          {img ? (
                            <img
                              src={img}
                              alt=""
                              style={{ width: 38, height: 38, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }}
                            />
                          ) : (
                            <div
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: 8,
                                background: '#fee2e2',
                                color: '#b91c1c',
                                fontWeight: 700,
                                fontSize: 11,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {offer.bank.toUpperCase()}
                            </div>
                          )}
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {offer.merchant_name || offer.title}
                            </div>
                            <div style={{ fontSize: 11.5, color: '#64748b' }}>
                              {offer.bank.toUpperCase()}
                              {offer.discount_percentage ? ` · ${offer.discount_percentage}% off` : ''}
                              {offer.valid_to ? ` · Until ${offer.valid_to.slice(0, 10)}` : ''}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedOffer && (
                  <SpaceBetween size="xs">
                    <Box fontSize="body-s" color="text-body-secondary">Quick tone templates:</Box>
                    <SpaceBetween direction="horizontal" size="xs">
                      {TEMPLATES.map((tpl) => (
                        <Button
                          key={tpl.key}
                          variant={activeTemplate === tpl.key ? 'primary' : 'normal'}
                          onClick={() => applyOfferToForm(selectedOffer, tpl.key)}
                        >
                          {tpl.label}
                        </Button>
                      ))}
                      <Button
                        variant="link"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            audienceType: 'banks',
                            audienceValues: selectedOffer.bank.toLowerCase(),
                          }))
                        }
                      >
                        Target {selectedOffer.bank.toUpperCase()} users
                      </Button>
                    </SpaceBetween>
                  </SpaceBetween>
                )}
              </SpaceBetween>
            </Container>

            <FormField
              label="Title"
              constraintText={`${titleLen} chars · Recommended ≤ 45 chars for clean lock-screen display`}
            >
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.detail.value })} />
            </FormField>

            <FormField
              label="Body"
              constraintText={`${bodyLen} chars · Recommended ≤ 120 chars`}
            >
              <Textarea
                rows={3}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.detail.value })}
              />
            </FormField>

            <FormField
              label="Deep link (offer page or route)"
              description="Opens this exact page on Web, Android & iOS (e.g. /offers/<id> or /explore?category=Dining)"
            >
              <Input value={form.deepLink} onChange={(e) => setForm({ ...form, deepLink: e.detail.value })} />
            </FormField>

            <ColumnLayout columns={2}>
              <FormField label="Audience">
                <Select
                  selectedOption={audienceOption}
                  options={AUDIENCE_OPTIONS}
                  onChange={(e) =>
                    setForm({ ...form, audienceType: e.detail.selectedOption.value ?? 'all' })
                  }
                />
              </FormField>
              <FormField label="Schedule (optional)">
                <input
                  type="datetime-local"
                  value={form.scheduledAt}
                  onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                  style={{ width: '100%', padding: '6px 8px', boxSizing: 'border-box', borderRadius: 8, border: '1px solid #7d8998' }}
                />
              </FormField>
            </ColumnLayout>

            {form.audienceType !== 'all' && (
              <FormField
                label={form.audienceType === 'banks' ? 'Bank codes' : 'Category slugs'}
                description="Comma-separated, e.g. hnb,boc or dining,travel"
              >
                <Input
                  value={form.audienceValues}
                  onChange={(e) => setForm({ ...form, audienceValues: e.detail.value })}
                />
              </FormField>
            )}

            <FormField label="Rich notification image (optional)">
              <SpaceBetween size="xs">
                <Input
                  placeholder="https://… or upload below"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.detail.value })}
                />
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => void onUpload(e.target.files?.[0])}
                />
                {uploading && <Box>Uploading image…</Box>}
              </SpaceBetween>
            </FormField>
          </SpaceBetween>

          <div style={{ position: 'sticky', top: 0 }}>
            <MultiPlatformPreview
              title={form.title}
              body={form.body}
              imageUrl={form.imageUrl || null}
              deepLink={form.deepLink || null}
            />
          </div>
        </ColumnLayout>
      </Modal>

      <Modal
        visible={preview != null}
        onDismiss={() => setPreview(null)}
        header="Notification preview"
        size="medium"
        footer={
          <Box float="right">
            <Button onClick={() => setPreview(null)}>Close</Button>
          </Box>
        }
      >
        {preview && (
          <SpaceBetween size="m">
            <MultiPlatformPreview
              title={preview.title}
              body={preview.body}
              imageUrl={preview.imageUrl}
              deepLink={preview.deepLink}
            />
            <Box color="text-body-secondary">
              Status: <strong>{preview.status}</strong> · Audience:{' '}
              {preview.audienceType === 'all' ? 'All users' : `${preview.audienceType} (${preview.audienceValues.join(', ')})`}
              {preview.errorMessage ? ` · Error: ${preview.errorMessage}` : ''}
            </Box>
          </SpaceBetween>
        )}
      </Modal>
    </PageLayout>
  );
}
