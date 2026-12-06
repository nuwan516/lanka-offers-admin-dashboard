import { useEffect, useMemo, useState } from 'react';
import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Box from '@cloudscape-design/components/box';
import Button from '@cloudscape-design/components/button';
import Container from '@cloudscape-design/components/container';
import FormField from '@cloudscape-design/components/form-field';
import Input from '@cloudscape-design/components/input';
import Select from '@cloudscape-design/components/select';
import Toggle from '@cloudscape-design/components/toggle';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import ColumnLayout from '@cloudscape-design/components/column-layout';
import {
  api,
  type ApiSiteEffectIntensity,
  type ApiSiteEffectScope,
  type ApiSiteEffectType,
  type ApiSiteEffectsConfig,
} from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';
import { SiteEffectsPreview } from '../components/SiteEffectsPreview';

const EFFECT_OPTIONS = [
  { label: 'None', value: 'none' },
  { label: 'Snow (Christmas)', value: 'snow' },
  { label: 'Sparkle (New Year)', value: 'sparkle' },
  { label: 'Confetti', value: 'confetti' },
  { label: 'Hearts (Valentine)', value: 'hearts' },
  { label: 'Lanterns / orbs', value: 'lanterns' },
];

const INTENSITY_OPTIONS = [
  { label: 'Low', value: 'low' },
  { label: 'Medium', value: 'medium' },
  { label: 'High', value: 'high' },
];

const SCOPE_OPTIONS = [
  { label: 'Homepage only', value: 'homepage' },
  { label: 'Sitewide (reserved)', value: 'sitewide' },
];

type FormState = {
  enabled: boolean;
  effectType: ApiSiteEffectType;
  intensity: ApiSiteEffectIntensity;
  scope: ApiSiteEffectScope;
  label: string;
  activeFrom: string;
  activeTo: string;
};

function toForm(config: ApiSiteEffectsConfig): FormState {
  return {
    enabled: config.enabled,
    effectType: config.effectType,
    intensity: config.intensity,
    scope: config.scope,
    label: config.label ?? '',
    activeFrom: config.activeFrom ? config.activeFrom.slice(0, 16) : '',
    activeTo: config.activeTo ? config.activeTo.slice(0, 16) : '',
  };
}

function previewShow(form: FormState): boolean {
  if (!form.enabled || form.effectType === 'none') return false;
  const now = Date.now();
  if (form.activeFrom) {
    const from = new Date(form.activeFrom).getTime();
    if (Number.isFinite(from) && from > now) return false;
  }
  if (form.activeTo) {
    const to = new Date(form.activeTo).getTime();
    if (Number.isFinite(to) && to < now) return false;
  }
  return true;
}

export default function SiteEffectsPage() {
  const { data, loading, error, refetch } = useApi(() => api.getSiteEffects(), []);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    if (data) setForm(toForm(data));
  }, [data]);

  const effectOption = useMemo(
    () => EFFECT_OPTIONS.find((o) => o.value === form?.effectType) ?? EFFECT_OPTIONS[0],
    [form?.effectType]
  );
  const intensityOption = useMemo(
    () => INTENSITY_OPTIONS.find((o) => o.value === form?.intensity) ?? INTENSITY_OPTIONS[1],
    [form?.intensity]
  );
  const scopeOption = useMemo(
    () => SCOPE_OPTIONS.find((o) => o.value === form?.scope) ?? SCOPE_OPTIONS[0],
    [form?.scope]
  );

  const willShow = form ? previewShow(form) : false;

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setFormError(null);
    setSavedAt(null);
    try {
      const updated = await api.updateSiteEffects({
        enabled: form.enabled,
        effectType: form.effectType,
        intensity: form.intensity,
        scope: form.scope,
        label: form.label.trim() || null,
        activeFrom: form.activeFrom ? new Date(form.activeFrom).toISOString() : null,
        activeTo: form.activeTo ? new Date(form.activeTo).toISOString() : null,
      });
      setForm(toForm(updated));
      setSavedAt(new Date().toISOString());
      refetch();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageLayout
      title="Site effects"
      description="Seasonal homepage overlays (snow, sparkle, …). Allowlisted presets only — no custom scripts. Web home reads this from the public API."
      breadcrumbs={[{ text: 'Site effects', href: '/site-effects' }]}
      error={error}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button iconName="refresh" onClick={refetch} disabled={loading}>
            Refresh
          </Button>
          <Button variant="primary" loading={saving} disabled={!form} onClick={() => void save()}>
            Save
          </Button>
        </SpaceBetween>
      }
    >
      <SpaceBetween size="l">
        {data && (
          <ColumnLayout columns={3} variant="text-grid">
            <div>
              <Box variant="awsui-key-label">Live on consumers</Box>
              <StatusIndicator type={willShow ? 'success' : 'stopped'}>
                {willShow ? 'Showing overlay' : 'Hidden'}
              </StatusIndicator>
            </div>
            <div>
              <Box variant="awsui-key-label">Effect</Box>
              <Box fontSize="heading-m">{form?.effectType ?? data.effectType}</Box>
            </div>
            <div>
              <Box variant="awsui-key-label">Updated</Box>
              <Box>{data.updatedAt.slice(0, 19).replace('T', ' ')} UTC</Box>
            </div>
          </ColumnLayout>
        )}

        <Container
          header={
            <Header variant="h2" description="Enable a preset for a date window; clients respect reduced-motion">
              Effect configuration
            </Header>
          }
        >
          {loading && !form ? (
            <Box>Loading…</Box>
          ) : form ? (
            <SpaceBetween size="m">
              {formError && <Box color="text-status-error">{formError}</Box>}
              {savedAt && (
                <StatusIndicator type="success">
                  Saved {savedAt.slice(0, 19).replace('T', ' ')} UTC
                </StatusIndicator>
              )}

              <Toggle
                checked={form.enabled}
                onChange={(e) => setForm({ ...form, enabled: e.detail.checked })}
              >
                Enable seasonal overlay
              </Toggle>

              <FormField label="Effect type">
                <Select
                  selectedOption={effectOption}
                  options={EFFECT_OPTIONS}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      effectType: (e.detail.selectedOption.value ?? 'none') as ApiSiteEffectType,
                    })
                  }
                />
              </FormField>

              <FormField label="Intensity" description="Particle density / opacity on the client">
                <Select
                  selectedOption={intensityOption}
                  options={INTENSITY_OPTIONS}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      intensity: (e.detail.selectedOption.value ??
                        'medium') as ApiSiteEffectIntensity,
                    })
                  }
                />
              </FormField>

              <FormField label="Scope" description="v1 web only mounts homepage">
                <Select
                  selectedOption={scopeOption}
                  options={SCOPE_OPTIONS}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      scope: (e.detail.selectedOption.value ?? 'homepage') as ApiSiteEffectScope,
                    })
                  }
                />
              </FormField>

              <FormField label="Admin label" description="Internal name, e.g. Christmas 2026">
                <Input
                  value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.detail.value })}
                  placeholder="Christmas 2026"
                />
              </FormField>

              <FormField label="Active from (optional)">
                <input
                  type="datetime-local"
                  value={form.activeFrom}
                  onChange={(e) => setForm({ ...form, activeFrom: e.target.value })}
                  style={{ width: '100%', padding: '6px 8px', boxSizing: 'border-box' }}
                />
              </FormField>

              <FormField label="Active to (optional)">
                <input
                  type="datetime-local"
                  value={form.activeTo}
                  onChange={(e) => setForm({ ...form, activeTo: e.target.value })}
                  style={{ width: '100%', padding: '6px 8px', boxSizing: 'border-box' }}
                />
              </FormField>

              <Container
                header={
                  <Header
                    variant="h3"
                    description={
                      willShow
                        ? `Consumers will see “${form.effectType}” (${form.intensity}) on ${form.scope}.`
                        : 'Consumers will not see an overlay (disabled, none, or outside date window).'
                    }
                  >
                    Live preview
                  </Header>
                }
              >
                <SiteEffectsPreview
                  show={willShow}
                  effectType={form.effectType}
                  intensity={form.intensity}
                />
              </Container>
            </SpaceBetween>
          ) : null}
        </Container>
      </SpaceBetween>
    </PageLayout>
  );
}
