import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Header from '@cloudscape-design/components/header';
import Container from '@cloudscape-design/components/container';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Box from '@cloudscape-design/components/box';
import ColumnLayout from '@cloudscape-design/components/column-layout';
import Button from '@cloudscape-design/components/button';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import Spinner from '@cloudscape-design/components/spinner';
import Table from '@cloudscape-design/components/table';
import Tabs from '@cloudscape-design/components/tabs';
import Alert from '@cloudscape-design/components/alert';
import Select from '@cloudscape-design/components/select';
import { api, type ApiValidationReport } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';

const BANK_OPTIONS = [
  { label: 'All banks', value: '' },
  { label: 'HNB', value: 'hnb' },
  { label: 'BOC', value: 'boc' },
  { label: 'Sampath', value: 'sampath' },
  { label: 'NDB', value: 'ndb' },
  { label: 'DFCC', value: 'dfcc' },
  { label: 'Seylan', value: 'seylan' },
  { label: "People's Bank", value: 'peoples' },
  { label: 'Pan Asia (PABC)', value: 'pabc' },
  { label: 'NSB', value: 'nsb' },
  { label: 'Commercial Bank', value: 'combank' },
];

export default function ValidationPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'rules';

  const [bankFilter, setBankFilter] = useState(BANK_OPTIONS[0]);
  const [revalidating, setRevalidating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: stats, loading: statsLoading, refetch: refetchStats } = useApi(() => api.stats(), []);
  const { data: vData, loading: vLoading, error, refetch: refetchAll } = useApi(
    () => api.validation({ limit: 100 }), []
  );
  const { data: failedData, loading: failedLoading, refetch: refetchFailed } = useApi(
    () => api.validation({ passed: false, limit: 100 }), []
  );

  const reports = vData?.items ?? [];
  const failed = failedData?.items ?? [];
  const llmReports = reports.filter(r => r.llm_score != null);
  const v = stats?.validation;
  const total = parseInt(v?.total_validated ?? '0', 10);
  const failures = parseInt(v?.validation_failures ?? '0', 10);
  const passRate = total > 0 ? Math.round(((total - failures) / total) * 100) : null;

  async function runRevalidate() {
    setRevalidating(true);
    setActionError(null);
    setFeedback(null);
    try {
      const res = await api.revalidate(bankFilter.value ? { bank: bankFilter.value } : undefined);
      setFeedback(
        `Re-validated ${res.total} offer(s): ${res.passed} passed, ${res.failed} failed` +
          (res.errors ? `, ${res.errors} error(s)` : '')
      );
      await Promise.all([refetchStats(), refetchAll(), refetchFailed()]);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    } finally {
      setRevalidating(false);
    }
  }

  return (
    <PageLayout
      title="Validation"
      description="Rule-based and LLM quality validation — re-run deterministic rules anytime (respects manual overrides)"
      breadcrumbs={[{ text: 'Validation', href: '/validation' }]}
      error={error}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Select
            selectedOption={bankFilter}
            onChange={e => setBankFilter(e.detail.selectedOption as typeof bankFilter)}
            options={BANK_OPTIONS}
          />
          <Button variant="primary" loading={revalidating} onClick={runRevalidate}>
            Re-validate {bankFilter.value ? bankFilter.label : 'all offers'}
          </Button>
          <Button onClick={() => navigate('/rules')}>Manage rules</Button>
        </SpaceBetween>
      }
    >
      {feedback && <Alert type="success" dismissible onDismiss={() => setFeedback(null)}>{feedback}</Alert>}
      {actionError && <Alert type="error" dismissible onDismiss={() => setActionError(null)}>{actionError}</Alert>}

      <Container header={<Header variant="h2">Summary</Header>}>
        <ColumnLayout columns={5} variant="text-grid">
          <div>
            <Box variant="awsui-key-label">Total validated</Box>
            {statsLoading ? <Spinner /> : <Box variant="awsui-value-large">{v?.total_validated ?? '0'}</Box>}
          </div>
          <div>
            <Box variant="awsui-key-label">Passed</Box>
            {statsLoading ? <Spinner /> : <StatusIndicator type={failures === 0 ? 'success' : 'warning'}>{total - failures}</StatusIndicator>}
          </div>
          <div>
            <Box variant="awsui-key-label">Failed</Box>
            {statsLoading ? <Spinner /> : <StatusIndicator type={failures > 0 ? 'error' : 'success'}>{failures}</StatusIndicator>}
          </div>
          <div>
            <Box variant="awsui-key-label">Pass rate</Box>
            {statsLoading ? <Spinner /> : <Box variant="awsui-value-large">{passRate != null ? `${passRate}%` : '—'}</Box>}
          </div>
          <div>
            <Box variant="awsui-key-label">LLM scored (avg)</Box>
            {statsLoading ? <Spinner /> : (
              <Box variant="awsui-value-large">
                {stats?.offers.llm_scored ?? '0'} ({stats?.offers.avg_llm_score ? `${stats.offers.avg_llm_score}/100` : '—'})
              </Box>
            )}
          </div>
        </ColumnLayout>
      </Container>

      <Tabs
        activeTabId={activeTab}
        onChange={e => setSearchParams({ tab: e.detail.activeTabId }, { replace: true })}
        tabs={[
          {
            id: 'rules',
            label: `Rule validation (${failed.length} failing)`,
            content: (
              <SpaceBetween size="l">
                {failed.length > 0 && (
                  <Table
                    loading={failedLoading}
                    header={<Header variant="h2" counter={`(${failed.length})`}>Failed validations</Header>}
                    columnDefinitions={[
                      {
                        id: 'title', header: 'Offer',
                        cell: (r: ApiValidationReport) => (
                          <Button variant="link" onClick={() => navigate(`/offers/${r.offer_id}/review`)}>{r.title}</Button>
                        ),
                      },
                      { id: 'bank', header: 'Bank', cell: (r: ApiValidationReport) => r.bank.toUpperCase() },
                      {
                        id: 'errors', header: 'Errors',
                        cell: (r: ApiValidationReport) => (
                          <SpaceBetween size="xxs">
                            {(r.rule_errors ?? []).map((e, i) => (
                              <StatusIndicator key={i} type="error">{e.field}: {e.message}</StatusIndicator>
                            ))}
                          </SpaceBetween>
                        ),
                      },
                      { id: 'created_at', header: 'Validated', cell: (r: ApiValidationReport) => new Date(r.created_at).toLocaleDateString() },
                    ]}
                    items={failed}
                    variant="embedded"
                  />
                )}
                <Table
                  loading={vLoading}
                  header={<Header variant="h2" counter={`(${reports.length})`}>Recent validation reports</Header>}
                  columnDefinitions={[
                    {
                      id: 'title', header: 'Offer',
                      cell: (r: ApiValidationReport) => (
                        <Button variant="link" onClick={() => navigate(`/offers/${r.offer_id}/review`)}>{r.title}</Button>
                      ),
                    },
                    { id: 'bank', header: 'Bank', cell: (r: ApiValidationReport) => r.bank.toUpperCase() },
                    {
                      id: 'passed', header: 'Result',
                      cell: (r: ApiValidationReport) => (
                        <StatusIndicator type={r.passed ? 'success' : 'error'}>{r.passed ? 'Passed' : 'Failed'}</StatusIndicator>
                      ),
                    },
                    { id: 'llm_score', header: 'LLM score', cell: (r: ApiValidationReport) => r.llm_score != null ? `${r.llm_score}/100` : '—' },
                    { id: 'created_at', header: 'Validated', cell: (r: ApiValidationReport) => new Date(r.created_at).toLocaleDateString() },
                  ]}
                  items={reports}
                  empty={<Box textAlign="center" color="inherit" padding={{ vertical: 'xl' }}>No validation reports yet.</Box>}
                  variant="embedded"
                />
              </SpaceBetween>
            ),
          },
          {
            id: 'llm',
            label: `LLM scoring (${llmReports.length})`,
            content: (
              <Table
                loading={vLoading}
                header={<Header variant="h2" counter={`(${llmReports.length})`}>LLM scored offers</Header>}
                columnDefinitions={[
                  {
                    id: 'title', header: 'Offer',
                    cell: (r: ApiValidationReport) => (
                      <Button variant="link" onClick={() => navigate(`/offers/${r.offer_id}/review`)}>{r.title}</Button>
                    ),
                  },
                  { id: 'bank', header: 'Bank', cell: (r: ApiValidationReport) => r.bank.toUpperCase() },
                  {
                    id: 'score', header: 'Score',
                    cell: (r: ApiValidationReport) => {
                      const s = r.llm_score ?? 0;
                      return <StatusIndicator type={s >= 80 ? 'success' : s >= 60 ? 'warning' : 'error'}>{s}/100</StatusIndicator>;
                    },
                  },
                  {
                    id: 'verdict', header: 'Verdict',
                    cell: (r: ApiValidationReport) => r.llm_valid != null
                      ? <StatusIndicator type={r.llm_valid ? 'success' : 'error'}>{r.llm_valid ? 'Valid' : 'Invalid'}</StatusIndicator>
                      : '—',
                  },
                  { id: 'provider', header: 'Provider / Model', cell: (r: ApiValidationReport) => [r.llm_provider, r.llm_model].filter(Boolean).join(' · ') || '—' },
                  { id: 'created_at', header: 'Validated', cell: (r: ApiValidationReport) => new Date(r.created_at).toLocaleDateString() },
                ]}
                items={llmReports}
                empty={<Box textAlign="center" color="inherit" padding={{ vertical: 'xl' }}>No LLM validation reports yet. Run a scraper with LLM enabled to score offers.</Box>}
                variant="embedded"
              />
            ),
          },
        ]}
      />
    </PageLayout>
  );
}
