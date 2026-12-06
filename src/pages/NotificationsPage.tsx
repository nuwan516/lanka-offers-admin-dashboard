import { useMemo, useState } from 'react';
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
import { api, type ApiPushNotification } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';

const AUDIENCE_OPTIONS = [
  { label: 'All users', value: 'all' },
  { label: 'Specific banks', value: 'banks' },
  { label: 'Categories', value: 'categories' },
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

function PhoneNotificationPreview({
  title,
  body,
  imageUrl,
}: {
  title: string;
  body: string;
  imageUrl?: string | null;
}) {
  return (
    <Box>
      <Header variant="h3">Phone preview</Header>
      <div
        style={{
          marginTop: 12,
          maxWidth: 320,
          marginInline: 'auto',
          borderRadius: 28,
          border: '3px solid #222',
          background: 'linear-gradient(180deg, #1a1a1a 0%, #111 100%)',
          padding: '18px 14px 22px',
          boxShadow: '0 12px 40px rgba(0,0,0,0.35)',
        }}
      >
        <div
          style={{
            height: 10,
            width: 64,
            borderRadius: 999,
            background: '#333',
            margin: '0 auto 14px',
          }}
        />
        <div
          style={{
            borderRadius: 16,
            background: '#fff',
            color: '#111',
            padding: 12,
            boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
          }}
        >
          <div style={{ fontSize: 11, color: '#666', marginBottom: 4 }}>Lanka Offers</div>
          <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.3 }}>
            {title.trim() || 'Title'}
          </div>
          <div style={{ fontSize: 13, marginTop: 4, color: '#333', lineHeight: 1.4 }}>
            {body.trim() || 'Body text…'}
          </div>
          {imageUrl ? (
            <img
              src={imageUrl}
              alt=""
              style={{
                display: 'block',
                width: '100%',
                marginTop: 10,
                borderRadius: 10,
                objectFit: 'cover',
                maxHeight: 140,
              }}
            />
          ) : null}
        </div>
      </div>
    </Box>
  );
}

export default function NotificationsPage() {
  const { data, loading, error, refetch } = useApi(() => api.notifications({ limit: 100 }), []);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ApiPushNotification | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<ApiPushNotification | null>(null);

  const items = data?.items ?? [];

  const audienceOption = useMemo(
    () => AUDIENCE_OPTIONS.find((o) => o.value === form.audienceType) ?? AUDIENCE_OPTIONS[0],
    [form.audienceType]
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (n: ApiPushNotification) => {
    setEditing(n);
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

  return (
    <PageLayout
      title="Push notifications"
      description="Compose, edit, schedule, and send FCM pushes (anonymous device tokens — no login required)"
      counter={loading ? undefined : `(${items.length})`}
      breadcrumbs={[{ text: 'Notifications', href: '/notifications' }]}
      error={error}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button iconName="refresh" onClick={refetch}>Refresh</Button>
          <Button variant="primary" onClick={openCreate}>Compose</Button>
        </SpaceBetween>
      }
    >
      <Table
        loading={loading}
        loadingText="Loading notifications"
        columnDefinitions={[
          { id: 'title', header: 'Title', cell: (n: ApiPushNotification) => n.title },
          {
            id: 'audience',
            header: 'Audience',
            cell: (n: ApiPushNotification) =>
              n.audienceType === 'all'
                ? 'All'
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
            id: 'scheduled',
            header: 'Scheduled',
            cell: (n: ApiPushNotification) => n.scheduledAt?.slice(0, 16).replace('T', ' ') ?? '—',
          },
          {
            id: 'sent',
            header: 'Sent',
            cell: (n: ApiPushNotification) => n.sentAt?.slice(0, 16).replace('T', ' ') ?? '—',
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
                  <Button onClick={() => void sendNow(n)}>Send now</Button>
                )}
                <Button onClick={() => void remove(n)}>Delete</Button>
              </SpaceBetween>
            ),
          },
        ]}
        items={items}
        empty={
          <Box textAlign="center" color="inherit" padding={{ vertical: 'xxl' }}>
            No notifications yet.
          </Box>
        }
        header={<Header variant="h2" counter={`(${items.length})`}>History</Header>}
        variant="full-page"
        stickyHeader
      />

      <Modal
        visible={modalOpen}
        onDismiss={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        header={editing ? 'Edit notification' : 'Compose notification'}
        size="large"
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
                Save draft / schedule
              </Button>
              <Button variant="primary" loading={saving} onClick={() => void saveAndSend()}>
                Send now
              </Button>
            </SpaceBetween>
          </Box>
        }
      >
        <SpaceBetween size="m">
          {formError && <Box color="text-status-error">{formError}</Box>}
          <FormField label="Title">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.detail.value })} />
          </FormField>
          <FormField label="Body">
            <Textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.detail.value })} />
          </FormField>
          <FormField label="Deep link" description="App/web path, e.g. /offers?category=Dining">
            <Input value={form.deepLink} onChange={(e) => setForm({ ...form, deepLink: e.detail.value })} />
          </FormField>
          <FormField label="Audience">
            <Select
              selectedOption={audienceOption}
              options={AUDIENCE_OPTIONS}
              onChange={(e) =>
                setForm({ ...form, audienceType: e.detail.selectedOption.value ?? 'all' })
              }
            />
          </FormField>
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
          <FormField label="Image (optional)">
            <SpaceBetween size="xs">
              <Input
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.detail.value })}
              />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => void onUpload(e.target.files?.[0])}
              />
              {uploading && <Box>Uploading…</Box>}
            </SpaceBetween>
          </FormField>
          <FormField label="Schedule (optional — leave empty to draft / send now)">
            <input
              type="datetime-local"
              value={form.scheduledAt}
              onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
              style={{ width: '100%', padding: '6px 8px', boxSizing: 'border-box' }}
            />
          </FormField>
          <PhoneNotificationPreview
            title={form.title}
            body={form.body}
            imageUrl={form.imageUrl || null}
          />
        </SpaceBetween>
      </Modal>

      <Modal
        visible={preview != null}
        onDismiss={() => setPreview(null)}
        header="Notification preview"
        footer={
          <Box float="right">
            <Button onClick={() => setPreview(null)}>Close</Button>
          </Box>
        }
      >
        {preview && (
          <SpaceBetween size="m">
            <PhoneNotificationPreview
              title={preview.title}
              body={preview.body}
              imageUrl={preview.imageUrl}
            />
            <Box color="text-body-secondary">
              Deep link: {preview.deepLink ?? '—'} · Status: {preview.status}
              {preview.errorMessage ? ` · Error: ${preview.errorMessage}` : ''}
            </Box>
          </SpaceBetween>
        )}
      </Modal>
    </PageLayout>
  );
}
