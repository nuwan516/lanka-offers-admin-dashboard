import { useNavigate } from 'react-router-dom';
import Header from '@cloudscape-design/components/header';
import Box from '@cloudscape-design/components/box';
import Container from '@cloudscape-design/components/container';
import ColumnLayout from '@cloudscape-design/components/column-layout';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import Spinner from '@cloudscape-design/components/spinner';
import Table from '@cloudscape-design/components/table';
import Button from '@cloudscape-design/components/button';
import SpaceBetween from '@cloudscape-design/components/space-between';
import { api, type ApiScrapeRun, type ApiValidationReport } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';

export default function ErrorsPage() {
  const navigate = useNavigate();
  const { data: runsData, loading: runsLoading, error: runsError, refetch: refetchRuns } = useApi(
    () => api.runs({ status: 'failed', limit: 100 }),
    [],
  );
  const { data: validData, loading: validLoading, error: validError, refetch: refetchValid } = useApi(
    () => api.validation({ passed: false, limit: 100 }),
    [],
  );

  const failedRuns = runsData?.items ?? [];
  const validFailures = validData?.items ?? [];
  const pageError = [runsError, validError].filter(Boolean).join(' · ') || null;

  return (
    <PageLayout
      title="Errors"
      description="Failed scrapes and validation failures from Neon Postgres"
      breadcrumbs={[{ text: 'Errors', href: '/errors' }]}
      error={pageError}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button
            iconName="refresh"
            onClick={() => {
              refetchRuns();
              refetchValid();
            }}
          >
            Refresh
          </Button>
          <Button onClick={() => navigate('/logs')}>Logs</Button>
        </SpaceBetween>
      }
    >
      <Container header={<Header variant="h2">Error summary</Header>}>
        <ColumnLayout columns={2} variant="text-grid">
          <div>
            <Box variant="awsui-key-label">Failed scrape runs</Box>
            {runsLoading ? (
              <Spinner />
            ) : (
              <StatusIndicator type={failedRuns.length > 0 ? 'error' : 'success'}>
                {failedRuns.length}
              </StatusIndicator>
            )}
          </div>
          <div>
            <Box variant="awsui-key-label">Validation failures</Box>
            {validLoading ? (
              <Spinner />
            ) : (
              <StatusIndicator type={validFailures.length > 0 ? 'error' : 'success'}>
                {validFailures.length}
              </StatusIndicator>
            )}
          </div>
        </ColumnLayout>
      </Container>

      <Table
        loading={runsLoading}
        loadingText="Loading failed runs"
        header={<Header variant="h2" counter={`(${failedRuns.length})`}>Failed scrape runs</Header>}
        columnDefinitions={[
          {
            id: 'bank',
            header: 'Bank',
            cell: (r: ApiScrapeRun) => <Box fontWeight="bold">{r.bank.toUpperCase()}</Box>,
          },
          {
            id: 'started_at',
            header: 'Time',
            cell: (r: ApiScrapeRun) => new Date(r.started_at).toLocaleString(),
          },
          { id: 'mode', header: 'Mode', cell: (r: ApiScrapeRun) => r.mode },
          {
            id: 'error_message',
            header: 'Error message',
            cell: (r: ApiScrapeRun) => r.error_message ?? '—',
          },
          {
            id: 'actions',
            header: '',
            cell: (r: ApiScrapeRun) => (
              <Button variant="inline-link" onClick={() => navigate(`/runs/${r.id}`)}>
                Open
              </Button>
            ),
          },
        ]}
        items={failedRuns}
        empty={
          <Box textAlign="center" color="inherit" padding={{ vertical: 'l' }}>
            No failed scrape runs.
          </Box>
        }
        variant="container"
      />

      <Table
        loading={validLoading}
        loadingText="Loading validation failures"
        header={
          <Header variant="h2" counter={`(${validFailures.length})`}>
            Validation failures
          </Header>
        }
        columnDefinitions={[
          {
            id: 'unique_id',
            header: 'Offer',
            cell: (r: ApiValidationReport) => r.unique_id ?? r.offer_id ?? '—',
          },
          {
            id: 'created_at',
            header: 'When',
            cell: (r: ApiValidationReport) =>
              r.created_at ? new Date(r.created_at).toLocaleString() : '—',
          },
          {
            id: 'llm_score',
            header: 'LLM score',
            cell: (r: ApiValidationReport) => r.llm_score ?? '—',
          },
          {
            id: 'issues',
            header: 'Issues',
            cell: (r: ApiValidationReport) => {
              const errs = Array.isArray(r.rule_errors) ? r.rule_errors : [];
              if (errs.length === 0) return r.llm_reasoning?.slice(0, 120) || 'Failed';
              return errs
                .slice(0, 3)
                .map((e) => (typeof e === 'string' ? e : `${e.field}: ${e.message}`))
                .join('; ');
            },
          },
          {
            id: 'actions',
            header: '',
            cell: (r: ApiValidationReport) =>
              r.offer_id ? (
                <Button variant="inline-link" onClick={() => navigate(`/offers/${r.offer_id}/review`)}>
                  Review
                </Button>
              ) : (
                '—'
              ),
          },
        ]}
        items={validFailures}
        empty={
          <Box textAlign="center" color="inherit" padding={{ vertical: 'l' }}>
            No validation failures recorded.
          </Box>
        }
        variant="container"
      />
    </PageLayout>
  );
}
