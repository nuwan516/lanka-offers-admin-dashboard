import { useEffect, useMemo, useState } from 'react';
import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Box from '@cloudscape-design/components/box';
import Button from '@cloudscape-design/components/button';
import Container from '@cloudscape-design/components/container';
import FormField from '@cloudscape-design/components/form-field';
import Input from '@cloudscape-design/components/input';
import Textarea from '@cloudscape-design/components/textarea';
import Select from '@cloudscape-design/components/select';
import Toggle from '@cloudscape-design/components/toggle';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import ColumnLayout from '@cloudscape-design/components/column-layout';
import {
  api,
  type ApiSubmitOfferPromptConfig,
  type ApiSubmitOfferThresholdMetric,
} from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';

const METRIC_OPTIONS = [
  { label: 'Published offer count', value: 'published_offer_count' },
  { label: 'Manual traction score', value: 'manual_traction_score' },
];

type FormState = {
  enabled: boolean;
  threshold: string;
  thresholdMetric: ApiSubmitOfferThresholdMetric;
  manualTractionScore: string;
  title: string;
  body: string;
  ctaText: string;
  ctaUrl: string;
  cooldownDays: string;
};

function toForm(config: ApiSubmitOfferPromptConfig): FormState {
  return {
    enabled: config.enabled,
    threshold: String(config.threshold),
    thresholdMetric: config.thresholdMetric,
    manualTractionScore: String(config.manualTractionScore),
    title: config.title,
    body: config.body,
    ctaText: config.ctaText,
    ctaUrl: config.ctaUrl ?? '',
    cooldownDays: config.cooldownDays == null ? '' : String(config.cooldownDays),
  };
}

function currentMetricValue(config: ApiSubmitOfferPromptConfig): number {
  return config.thresholdMetric === 'manual_traction_score'
    ? config.manualTractionScore
    : config.publishedOfferCount;
}

export default function SubmitOfferPromptPage() {
  const { data, loading, error, refetch } = useApi(() => api.getSubmitOfferPrompt(), []);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    if (data) setForm(toForm(data));
  }, [data]);

  const metricOption = useMemo(
    () =>
      METRIC_OPTIONS.find((o) => o.value === form?.thresholdMetric) ?? METRIC_OPTIONS[0],
    [form?.thresholdMetric]
  );

  const previewShow = useMemo(() => {
    if (!form || !data) return false;
    const threshold = parseInt(form.threshold, 10);
    if (!Number.isFinite(threshold)) return false;
    const current =
      form.thresholdMetric === 'manual_traction_score'
        ? parseInt(form.manualTractionScore, 10) || 0
        : data.publishedOfferCount;
    return form.enabled && current >= threshold;
  }, [form, data]);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setFormError(null);
    setSavedAt(null);
    try {
      const threshold = parseInt(form.threshold, 10);
      const manualTractionScore = parseInt(form.manualTractionScore, 10);
      if (!form.title.trim() || !form.body.trim() || !form.ctaText.trim()) {
        throw new Error('Title, body, and CTA text are required');
      }
      if (!Number.isFinite(threshold) || threshold < 0) {
        throw new Error('Threshold must be a non-negative integer');
      }
      if (!Number.isFinite(manualTractionScore) || manualTractionScore < 0) {
        throw new Error('Manual traction score must be a non-negative integer');
      }
      const cooldownRaw = form.cooldownDays.trim();
      const cooldownDays =
        cooldownRaw === '' ? null : parseInt(cooldownRaw, 10);
      if (cooldownDays != null && (!Number.isFinite(cooldownDays) || cooldownDays < 0)) {
        throw new Error('Cooldown days must be empty or a non-negative integer');
      }

      const updated = await api.updateSubmitOfferPrompt({
        enabled: form.enabled,
        threshold,
        thresholdMetric: form.thresholdMetric,
        manualTractionScore,
        title: form.title.trim(),
        body: form.body.trim(),
        ctaText: form.ctaText.trim(),
        ctaUrl: '',
        cooldownDays,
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
      title="Feedback prompt"
      description="Controls the floating in-app feedback questionnaire on web and mobile (not Play Store). Off until enabled and the threshold is met."
      breadcrumbs={[{ text: 'Feedback prompt', href: '/submit-offer-prompt' }]}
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
              <Box variant="awsui-key-label">Published offers</Box>
              <Box fontSize="display-l">{data.publishedOfferCount}</Box>
            </div>
            <div>
              <Box variant="awsui-key-label">Current metric value</Box>
              <Box fontSize="display-l">{currentMetricValue(data)}</Box>
            </div>
            <div>
              <Box variant="awsui-key-label">Apps will show drawer</Box>
              <StatusIndicator type={previewShow ? 'success' : 'stopped'}>
                {previewShow ? 'Yes (show=true)' : 'No (hidden)'}
              </StatusIndicator>
            </div>
          </ColumnLayout>
        )}

        <Container
          header={
            <Header
              variant="h2"
              description="Copy shown on the feedback bar. Answers are collected in-app and listed under Feedback responses — never opens Play Store."
            >
              Prompt configuration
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
                Enable feedback drawer
              </Toggle>

              <FormField
                label="Threshold metric"
                description="Use published offer count automatically, or set a manual traction score"
              >
                <Select
                  selectedOption={metricOption}
                  options={METRIC_OPTIONS}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      thresholdMetric: (e.detail.selectedOption.value ??
                        'published_offer_count') as ApiSubmitOfferThresholdMetric,
                    })
                  }
                />
              </FormField>

              <FormField
                label="Threshold"
                description="Drawer shows only when enabled AND current value ≥ this number"
              >
                <Input
                  type="number"
                  value={form.threshold}
                  onChange={(e) => setForm({ ...form, threshold: e.detail.value })}
                />
              </FormField>

              {form.thresholdMetric === 'manual_traction_score' && (
                <FormField label="Manual traction score">
                  <Input
                    type="number"
                    value={form.manualTractionScore}
                    onChange={(e) =>
                      setForm({ ...form, manualTractionScore: e.detail.value })
                    }
                  />
                </FormField>
              )}

              <FormField
                label="Cooldown days"
                description="Empty = no cooldown. Clients hide the drawer locally after dismiss for this many days."
              >
                <Input
                  type="number"
                  value={form.cooldownDays}
                  onChange={(e) => setForm({ ...form, cooldownDays: e.detail.value })}
                  placeholder="e.g. 14"
                />
              </FormField>

              <FormField label="Title">
                <Input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.detail.value })}
                />
              </FormField>
              <FormField label="Body">
                <Textarea
                  value={form.body}
                  onChange={(e) => setForm({ ...form, body: e.detail.value })}
                  rows={4}
                />
              </FormField>
              <FormField label="CTA text">
                <Input
                  value={form.ctaText}
                  onChange={(e) => setForm({ ...form, ctaText: e.detail.value })}
                />
              </FormField>
              <FormField
                label="CTA URL (ignored)"
                description="Kept for backward compatibility. Clients always show the in-app questionnaire and never open this URL."
              >
                <Input
                  value={form.ctaUrl}
                  onChange={(e) => setForm({ ...form, ctaUrl: e.detail.value })}
                  placeholder="Leave empty"
                  disabled
                />
              </FormField>

              <Container header={<Header variant="h3">Live preview</Header>}>
                <Box padding="s">
                  <Box fontWeight="bold">{form.title || 'Title'}</Box>
                  <Box padding={{ top: 'xs' }}>{form.body || 'Body…'}</Box>
                  <Box padding={{ top: 's' }} color="text-status-info">
                    {form.ctaText || 'Share feedback'} → in-app questions
                  </Box>
                </Box>
              </Container>
            </SpaceBetween>
          ) : null}
        </Container>
      </SpaceBetween>
    </PageLayout>
  );
}
