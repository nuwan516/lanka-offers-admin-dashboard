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
import Toggle from '@cloudscape-design/components/toggle';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import { api, type ApiBanner, type ApiBannerType, type ApiFeaturedMode } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';
import { BannerHeroPreview } from '../components/BannerHeroPreview';

const PLACEMENTS = [
  { label: 'Homepage hero (web/mobile carousel)', value: 'homepage-hero' },
  { label: 'Top bar (slim strip above header)', value: 'top-bar' },
  { label: 'Mobile drawer (announcement sheet)', value: 'mobile-drawer' },
  { label: 'Offers list', value: 'offers-list' },
  { label: 'Offer detail', value: 'offer-detail' },
];

const BANNER_TYPES = [
  { label: 'Promotional (full image + text + CTA)', value: 'PROMOTIONAL' },
  { label: 'Featured offers slider (dynamic or manual)', value: 'FEATURED_OFFERS' },
  { label: 'Mixed (promo slide first, then featured offers)', value: 'MIXED' },
];

const FEATURED_MODES = [
  { label: 'Manual pick (offer IDs)', value: 'MANUAL' },
  { label: 'Highest discount', value: 'HIGHEST_DISCOUNT' },
  { label: 'Recently published', value: 'RECENTLY_PUBLISHED' },
  { label: 'Nearby offers (by user location)', value: 'NEARBY' },
];

const emptyForm = {
  title: '',
  subtitle: '',
  imageUrl: '',
  ctaText: '',
  ctaUrl: '',
  placement: 'homepage-hero',
  activeFrom: '',
  activeTo: '',
  priority: '100',
  isActive: false,
  targetAudience: '',
  bannerType: 'PROMOTIONAL' as ApiBannerType,
  badgeText: '',
  featuredMode: 'HIGHEST_DISCOUNT' as ApiFeaturedMode,
  featuredOfferIds: '',
  featuredLimit: '5',
  backgroundColor: '',
  textColor: '',
};

function parseOfferIds(raw: string): string[] {
  return raw
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function BannersPage() {
  const { data, loading, error, refetch } = useApi(() => api.banners({ includeInactive: true }), []);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ApiBanner | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const items = data?.items ?? [];

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (banner: ApiBanner) => {
    setEditing(banner);
    setForm({
      title: banner.title,
      subtitle: banner.subtitle ?? '',
      imageUrl: banner.imageUrl ?? '',
      ctaText: banner.ctaText ?? '',
      ctaUrl: banner.ctaUrl ?? '',
      placement: banner.placement,
      activeFrom: banner.activeFrom ? banner.activeFrom.slice(0, 16) : '',
      activeTo: banner.activeTo ? banner.activeTo.slice(0, 16) : '',
      priority: String(banner.priority),
      isActive: banner.isActive,
      targetAudience: banner.targetAudience ?? '',
      bannerType: banner.bannerType ?? 'PROMOTIONAL',
      badgeText: banner.badgeText ?? '',
      featuredMode: banner.featuredMode ?? 'HIGHEST_DISCOUNT',
      featuredOfferIds: (banner.featuredOfferIds ?? []).join('\n'),
      featuredLimit: String(banner.featuredLimit ?? 5),
      backgroundColor: banner.backgroundColor ?? '',
      textColor: banner.textColor ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const placementOption = useMemo(
    () => PLACEMENTS.find((p) => p.value === form.placement) ?? PLACEMENTS[0],
    [form.placement]
  );
  const typeOption = useMemo(
    () => BANNER_TYPES.find((t) => t.value === form.bannerType) ?? BANNER_TYPES[0],
    [form.bannerType]
  );
  const modeOption = useMemo(
    () => FEATURED_MODES.find((m) => m.value === form.featuredMode) ?? FEATURED_MODES[0],
    [form.featuredMode]
  );

  const save = async () => {
    setSaving(true);
    setFormError(null);
    try {
      const hasFeatured = form.bannerType === 'FEATURED_OFFERS' || form.bannerType === 'MIXED';
      const featuredOfferIds = hasFeatured && form.featuredMode === 'MANUAL'
        ? parseOfferIds(form.featuredOfferIds)
        : [];
      const payload = {
        title: form.title.trim(),
        subtitle: form.subtitle.trim() || null,
        imageUrl: form.imageUrl.trim() || null,
        ctaText: form.ctaText.trim() || null,
        ctaUrl: form.ctaUrl.trim() || null,
        placement: form.placement,
        activeFrom: form.activeFrom ? new Date(form.activeFrom).toISOString() : null,
        activeTo: form.activeTo ? new Date(form.activeTo).toISOString() : null,
        priority: parseInt(form.priority, 10) || 100,
        isActive: form.isActive,
        targetAudience: form.targetAudience.trim() || null,
        bannerType: form.bannerType,
        badgeText: form.badgeText.trim() || null,
        featuredMode: hasFeatured ? form.featuredMode : null,
        featuredOfferIds,
        featuredLimit: Math.min(5, Math.max(1, parseInt(form.featuredLimit, 10) || 5)),
        backgroundColor: form.backgroundColor.trim() || null,
        textColor: form.textColor.trim() || null,
      };
      if (!payload.title) throw new Error('Title is required');
      if (hasFeatured && !payload.featuredMode) throw new Error('Featured mode is required');
      if (editing) await api.updateBanner(editing.id, payload);
      else await api.createBanner(payload);
      setModalOpen(false);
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
      const uploaded = await api.uploadBannerImage(file);
      setForm((f) => ({ ...f, imageUrl: uploaded.imageUrl }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setUploading(false);
    }
  };

  const remove = async (banner: ApiBanner) => {
    if (!window.confirm(`Delete banner "${banner.title}"?`)) return;
    await api.deleteBanner(banner.id);
    refetch();
  };

  return (
    <PageLayout
      title="Banners"
      description="Use homepage-hero for the main carousel (FEATURED_OFFERS or PROMOTIONAL). Top-bar is a slim strip above the header — not the hero. Only Active + matching placement banners appear on the site."
      counter={loading ? undefined : `(${items.length})`}
      breadcrumbs={[{ text: 'Banners', href: '/banners' }]}
      error={error}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button iconName="refresh" onClick={refetch}>Refresh</Button>
          <Button variant="primary" onClick={openCreate}>Create banner</Button>
        </SpaceBetween>
      }
    >
      <Table
        loading={loading}
        loadingText="Loading banners"
        columnDefinitions={[
          {
            id: 'preview',
            header: 'Image',
            cell: (b: ApiBanner) =>
              b.imageUrl ? (
                <img src={b.imageUrl} alt="" style={{ width: 72, height: 40, objectFit: 'cover', borderRadius: 4 }} />
              ) : (
                '—'
              ),
          },
          { id: 'title', header: 'Title', cell: (b: ApiBanner) => b.title },
          {
            id: 'type',
            header: 'Type',
            cell: (b: ApiBanner) => b.bannerType ?? 'PROMOTIONAL',
          },
          { id: 'placement', header: 'Placement', cell: (b: ApiBanner) => b.placement },
          {
            id: 'active',
            header: 'Active',
            cell: (b: ApiBanner) =>
              b.isActive ? (
                <StatusIndicator type="success">On</StatusIndicator>
              ) : (
                <StatusIndicator type="stopped">Off</StatusIndicator>
              ),
          },
          { id: 'priority', header: 'Order', cell: (b: ApiBanner) => b.priority },
          {
            id: 'window',
            header: 'Window',
            cell: (b: ApiBanner) =>
              [b.activeFrom?.slice(0, 10) ?? '…', b.activeTo?.slice(0, 10) ?? '…'].join(' → '),
          },
          {
            id: 'actions',
            header: 'Actions',
            cell: (b: ApiBanner) => (
              <SpaceBetween direction="horizontal" size="xs">
                <Button onClick={() => openEdit(b)}>Edit</Button>
                <Button onClick={() => remove(b)}>Delete</Button>
              </SpaceBetween>
            ),
          },
        ]}
        items={items}
        empty={
          <Box textAlign="center" color="inherit" padding={{ vertical: 'xxl' }}>
            No banners yet. Create a PROMOTIONAL or FEATURED_OFFERS banner for the homepage hero.
          </Box>
        }
        header={<Header variant="h2" counter={`(${items.length})`}>All banners</Header>}
        variant="full-page"
        stickyHeader
      />

      <Modal
        visible={modalOpen}
        onDismiss={() => setModalOpen(false)}
        header={editing ? 'Edit banner' : 'Create banner'}
        size="large"
        footer={
          <Box float="right">
            <SpaceBetween direction="horizontal" size="xs">
              <Button onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button variant="primary" loading={saving} onClick={save}>
                Save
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
          <FormField label="Subtitle">
            <Textarea
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.detail.value })}
            />
          </FormField>
          <FormField label="Type">
            <Select
              selectedOption={typeOption}
              options={BANNER_TYPES}
              onChange={(e) =>
                setForm({
                  ...form,
                  bannerType: (e.detail.selectedOption.value as ApiBannerType) ?? 'PROMOTIONAL',
                })
              }
            />
          </FormField>
          <FormField label="Placement">
            <Select
              selectedOption={placementOption}
              options={PLACEMENTS}
              onChange={(e) =>
                setForm({ ...form, placement: e.detail.selectedOption.value ?? 'homepage-hero' })
              }
            />
          </FormField>
          {(form.bannerType === 'PROMOTIONAL' || form.bannerType === 'MIXED') && (
            <FormField label="Image URL" description="Upload a hero image or paste an absolute URL">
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
                {form.imageUrl && (
                  <img
                    src={form.imageUrl}
                    alt="Preview"
                    style={{ maxWidth: '100%', maxHeight: 160, objectFit: 'cover', borderRadius: 8 }}
                  />
                )}
              </SpaceBetween>
            </FormField>
          )}
          {(form.bannerType === 'FEATURED_OFFERS' || form.bannerType === 'MIXED') && (
            <>
              <FormField label="Featured mode" description="How offers are selected for offer slides">
                <Select
                  selectedOption={modeOption}
                  options={FEATURED_MODES}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      featuredMode:
                        (e.detail.selectedOption.value as ApiFeaturedMode) ?? 'HIGHEST_DISCOUNT',
                    })
                  }
                />
              </FormField>
              <FormField label="Featured offer limit (1–5)">
                <Input
                  value={form.featuredLimit}
                  onChange={(e) => setForm({ ...form, featuredLimit: e.detail.value })}
                />
              </FormField>
              {form.featuredMode === 'MANUAL' ? (
                <FormField
                  label="Offer IDs"
                  description="One UUID per line (or comma-separated). Order is preserved."
                >
                  <Textarea
                    value={form.featuredOfferIds}
                    onChange={(e) => setForm({ ...form, featuredOfferIds: e.detail.value })}
                    rows={4}
                  />
                </FormField>
              ) : null}
            </>
          )}
          <FormField label="Badge text" description="Optional short pill (e.g. Up to 70% OFF)">
            <Input
              value={form.badgeText}
              onChange={(e) => setForm({ ...form, badgeText: e.detail.value })}
            />
          </FormField>
          <FormField label="CTA text">
            <Input value={form.ctaText} onChange={(e) => setForm({ ...form, ctaText: e.detail.value })} />
          </FormField>
          <FormField label="CTA link">
            <Input value={form.ctaUrl} onChange={(e) => setForm({ ...form, ctaUrl: e.detail.value })} />
          </FormField>
          <FormField label="Display order (lower = first)">
            <Input value={form.priority} onChange={(e) => setForm({ ...form, priority: e.detail.value })} />
          </FormField>
          <FormField label="Active from (local)">
            <input
              type="datetime-local"
              value={form.activeFrom}
              onChange={(e) => setForm({ ...form, activeFrom: e.target.value })}
              style={{ width: '100%', padding: '6px 8px', boxSizing: 'border-box' }}
            />
          </FormField>
          <FormField label="Active to (local)">
            <input
              type="datetime-local"
              value={form.activeTo}
              onChange={(e) => setForm({ ...form, activeTo: e.target.value })}
              style={{ width: '100%', padding: '6px 8px', boxSizing: 'border-box' }}
            />
          </FormField>
          <FormField label="Background color (optional)" description="Hex color e.g. #8f0a22 (leave empty for default brand gradient)">
            <SpaceBetween direction="horizontal" size="xs">
              <input
                type="color"
                value={/^#[0-9a-fA-F]{6}$/.test(form.backgroundColor) ? form.backgroundColor : '#8f0a22'}
                onChange={(e) => setForm({ ...form, backgroundColor: e.target.value })}
                style={{ width: 40, height: 32, padding: 2, borderRadius: 4, border: '1px solid #ccc' }}
              />
              <Input
                value={form.backgroundColor}
                placeholder="#8f0a22"
                onChange={(e) => setForm({ ...form, backgroundColor: e.detail.value })}
              />
              {form.backgroundColor && (
                <Button onClick={() => setForm({ ...form, backgroundColor: '' })}>Clear</Button>
              )}
            </SpaceBetween>
          </FormField>
          <FormField label="Text color (optional)" description="Hex color e.g. #ffffff (leave empty for default white)">
            <SpaceBetween direction="horizontal" size="xs">
              <input
                type="color"
                value={/^#[0-9a-fA-F]{6}$/.test(form.textColor) ? form.textColor : '#ffffff'}
                onChange={(e) => setForm({ ...form, textColor: e.target.value })}
                style={{ width: 40, height: 32, padding: 2, borderRadius: 4, border: '1px solid #ccc' }}
              />
              <Input
                value={form.textColor}
                placeholder="#ffffff"
                onChange={(e) => setForm({ ...form, textColor: e.detail.value })}
              />
              {form.textColor && (
                <Button onClick={() => setForm({ ...form, textColor: '' })}>Clear</Button>
              )}
            </SpaceBetween>
          </FormField>
          <Toggle
            checked={form.isActive}
            onChange={(e) => setForm({ ...form, isActive: e.detail.checked })}
          >
            Active
          </Toggle>
          {(form.placement === 'homepage-hero' ||
            form.bannerType === 'FEATURED_OFFERS' ||
            form.bannerType === 'MIXED') && (
            <BannerHeroPreview
              bannerType={form.bannerType}
              title={form.title}
              subtitle={form.subtitle}
              imageUrl={form.imageUrl}
              ctaText={form.ctaText}
              badgeText={form.badgeText}
              featuredMode={form.featuredMode}
              featuredLimit={form.featuredLimit}
              featuredOfferIds={form.featuredOfferIds}
              backgroundColor={form.backgroundColor}
              textColor={form.textColor}
            />
          )}
        </SpaceBetween>
      </Modal>
    </PageLayout>
  );
}
