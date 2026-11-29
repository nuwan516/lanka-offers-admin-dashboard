import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Container from '@cloudscape-design/components/container';
import FormField from '@cloudscape-design/components/form-field';
import Toggle from '@cloudscape-design/components/toggle';
import Button from '@cloudscape-design/components/button';
import ColumnLayout from '@cloudscape-design/components/column-layout';
import Alert from '@cloudscape-design/components/alert';
import Box from '@cloudscape-design/components/box';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import Spinner from '@cloudscape-design/components/spinner';
import Link from '@cloudscape-design/components/link';
import { useNavigate } from 'react-router-dom';
import PageLayout from '../components/PageLayout';
import { useTheme } from '../hooks/useTheme';
import { api } from '../services/api';
import { useApi } from '../services/use-api';

type HealthPayload = {
  status?: string;
  timestamp?: string;
  components?: {
    database?: { status?: string; latencyMs?: number };
    workers?: { activeCount?: number; status?: string };
    scheduler?: { status?: string; globalEnabled?: boolean };
  };
};

export default function SettingsPage() {
  const navigate = useNavigate();
  const { isDark, setMode } = useTheme();
  const { data: health, loading: healthLoading, error: healthError, refetch: refetchHealth } = useApi(
    () => api.health() as Promise<HealthPayload>,
    [],
  );
  const { data: cost, loading: costLoading, error: costError, refetch: refetchCost } = useApi(
    () => api.costControlStatus(),
    [],
  );
  const { data: schedule, loading: scheduleLoading, error: scheduleError, refetch: refetchSchedule } =
    useApi(() => api.getScheduleStatus(), []);

  const pageError = [healthError, costError, scheduleError].filter(Boolean).join(' · ') || null;
  const policy = cost?.policy;
  const dbOk = health?.components?.database?.status === 'connected';

  return (
    <PageLayout
      title="Settings"
      description="Operator preferences and live system configuration (read from API)"
      breadcrumbs={[{ text: 'Settings', href: '/settings' }]}
      error={pageError}
      actions={
        <SpaceBetween direction="horizontal" size="xs">
          <Button
            iconName="refresh"
            onClick={() => {
              refetchHealth();
              refetchCost();
              refetchSchedule();
            }}
          >
            Refresh
          </Button>
          <Button onClick={() => navigate('/cost-control')}>Cost &amp; budget</Button>
          <Button onClick={() => navigate('/schedule')}>Scheduler</Button>
        </SpaceBetween>
      }
    >
      <Alert type="info" header="Configuration model">
        Pipeline thresholds, LLM providers, and scrape concurrency are controlled by the admin API
        environment. This page shows live status and browser theme only.
      </Alert>

      <Container header={<Header variant="h2">Appearance</Header>}>
        <FormField
          label="Theme mode"
          description="Cloudscape visual refresh. Saved in this browser only."
        >
          <Toggle
            checked={isDark}
            onChange={({ detail }) => setMode(detail.checked ? 'dark' : 'light')}
          >
            {isDark ? 'Dark mode' : 'Light mode'}
          </Toggle>
        </FormField>
      </Container>

      <Container header={<Header variant="h2">API health</Header>}>
        {healthLoading ? (
          <Spinner />
        ) : (
          <ColumnLayout columns={3} variant="text-grid">
            <div>
              <Box variant="awsui-key-label">Status</Box>
              <StatusIndicator type={health?.status === 'healthy' ? 'success' : 'warning'}>
                {health?.status ?? 'unknown'}
              </StatusIndicator>
            </div>
            <div>
              <Box variant="awsui-key-label">Database</Box>
              <StatusIndicator type={dbOk ? 'success' : 'error'}>
                {health?.components?.database?.status ?? '—'}
                {health?.components?.database?.latencyMs != null
                  ? ` (${health.components.database.latencyMs} ms)`
                  : ''}
              </StatusIndicator>
            </div>
            <div>
              <Box variant="awsui-key-label">Checked at</Box>
              <Box>{health?.timestamp ? new Date(health.timestamp).toLocaleString() : '—'}</Box>
            </div>
          </ColumnLayout>
        )}
      </Container>

      <Container header={<Header variant="h2">Cost &amp; LLM policy (live)</Header>}>
        {costLoading ? (
          <Spinner />
        ) : (
          <ColumnLayout columns={3} variant="text-grid">
            <div>
              <Box variant="awsui-key-label">LLM validation</Box>
              <StatusIndicator type={policy?.llmValidationEnabled ? 'success' : 'stopped'}>
                {policy?.llmValidationEnabled ? 'Enabled' : 'Disabled'}
              </StatusIndicator>
            </div>
            <div>
              <Box variant="awsui-key-label">Primary provider</Box>
              <Box>{policy?.llmPrimaryProvider ?? '—'}</Box>
            </div>
            <div>
              <Box variant="awsui-key-label">Geo provider calls</Box>
              <StatusIndicator type={policy?.geoProviderCallsEnabled ? 'success' : 'stopped'}>
                {policy?.geoProviderCallsEnabled ? 'Enabled' : 'Disabled'}
              </StatusIndicator>
            </div>
          </ColumnLayout>
        )}
        <Box padding={{ top: 's' }}>
          <Link
            href="#"
            onFollow={(e) => {
              e.preventDefault();
              navigate('/cost-control');
            }}
          >
            Open cost &amp; budget tracker
          </Link>
        </Box>
      </Container>

      <Container header={<Header variant="h2">Scheduler</Header>}>
        {scheduleLoading ? (
          <Spinner />
        ) : (
          <ColumnLayout columns={2} variant="text-grid">
            <div>
              <Box variant="awsui-key-label">Global scheduler</Box>
              <StatusIndicator type={schedule?.enabled ? 'success' : 'stopped'}>
                {schedule?.enabled ? 'Enabled' : 'Paused (default safe)'}
              </StatusIndicator>
            </div>
            <div>
              <Box variant="awsui-key-label">Bank schedules</Box>
              <Box>
                {schedule?.activeSchedules ?? 0} active / {schedule?.totalSchedules ?? 0} total
              </Box>
            </div>
          </ColumnLayout>
        )}
        <Box padding={{ top: 's' }}>
          <Link
            href="#"
            onFollow={(e) => {
              e.preventDefault();
              navigate('/schedule');
            }}
          >
            Manage schedule
          </Link>
        </Box>
      </Container>
    </PageLayout>
  );
}
