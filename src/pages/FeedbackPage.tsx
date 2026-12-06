import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Box from '@cloudscape-design/components/box';
import Table from '@cloudscape-design/components/table';
import Button from '@cloudscape-design/components/button';
import { api } from '../services/api';
import { useApi } from '../services/use-api';
import PageLayout from '../components/PageLayout';

const LABELS: Record<string, Record<string, string>> = {
  usefulness: { very: 'Very useful', somewhat: 'Somewhat useful', not: 'Not useful yet' },
  wishlist: {
    shops: 'Local shops/restaurants',
    events: 'Events',
    both: 'Both',
    enough: 'Bank offers enough',
  },
};

function formatAnswers(answers: Record<string, string>): string {
  return Object.entries(answers)
    .map(([key, value]) => {
      const mapped = LABELS[key]?.[value] ?? value;
      return `${key}: ${mapped}`;
    })
    .join(' · ');
}

export default function FeedbackPage() {
  const { data, loading, error, refetch } = useApi(() => api.feedback({ limit: 100 }), []);
  const items = data?.items ?? [];

  return (
    <PageLayout
      title="Customer feedback"
      description="Answers from the in-app vote / feedback drawer (not Play Store ratings)"
      counter={loading ? undefined : `(${data?.total ?? items.length})`}
      breadcrumbs={[{ text: 'Feedback', href: '/feedback' }]}
      error={error}
      actions={
        <Button iconName="refresh" onClick={refetch}>
          Refresh
        </Button>
      }
    >
      <Table
        loading={loading}
        loadingText="Loading feedback"
        columnDefinitions={[
          {
            id: 'when',
            header: 'Submitted',
            cell: (row) => row.createdAt?.slice(0, 19).replace('T', ' ') ?? '—',
          },
          {
            id: 'source',
            header: 'Source',
            cell: (row) => row.source ?? '—',
          },
          {
            id: 'locale',
            header: 'Locale',
            cell: (row) => row.locale ?? '—',
          },
          {
            id: 'answers',
            header: 'Answers',
            cell: (row) => formatAnswers(row.answers ?? {}),
          },
        ]}
        items={items}
        empty={
          <Box textAlign="center" color="inherit" padding={{ vertical: 'xxl' }}>
            No feedback yet. When consumers submit the drawer questionnaire, rows appear here.
          </Box>
        }
        header={<Header variant="h2" counter={`(${items.length})`}>Responses</Header>}
        variant="full-page"
        stickyHeader
      />
      <SpaceBetween size="s">
        <Box variant="p" color="text-body-secondary">
          Prompt copy is edited under Submit-offer prompt. The drawer always collects these
          questions in-app — it no longer opens the Play Store.
        </Box>
      </SpaceBetween>
    </PageLayout>
  );
}
