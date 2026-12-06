import { lazy, Suspense, type ReactNode } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Box, Spinner } from '@cloudscape-design/components';
import AppLayout from './layouts/AppLayout';
import OverviewPage from './pages/OverviewPage';

// Route-level code splitting for production performance
const ScrapeRunsPage = lazy(() => import('./pages/ScrapeRunsPage'));
const ScrapeRunDetailPage = lazy(() => import('./pages/ScrapeRunDetailPage'));
const RunScraperPage = lazy(() => import('./pages/RunScraperPage'));
const OffersPage = lazy(() => import('./pages/OffersPage'));
const OfferReviewWorkspacePage = lazy(() => import('./pages/OfferReviewWorkspacePage'));
const RawEvidencePage = lazy(() => import('./pages/RawEvidencePage'));
const MerchantsPage = lazy(() => import('./pages/MerchantsPage'));
const MerchantDetailPage = lazy(() => import('./pages/MerchantDetailPage'));
const BranchesPage = lazy(() => import('./pages/BranchesPage'));
const DuplicateDetectionPage = lazy(() => import('./pages/DuplicateDetectionPage'));
const ReviewQueuePage = lazy(() => import('./pages/ReviewQueuePage'));
const LlmValidationPage = lazy(() => import('./pages/LlmValidationPage'));
const RulesPage = lazy(() => import('./pages/RulesPage'));
const BankParserRulesPage = lazy(() => import('./pages/BankParserRulesPage'));
const GeoMapPage = lazy(() => import('./pages/GeoMapPage'));
const GeoUnresolvedPage = lazy(() => import('./pages/GeoUnresolvedPage'));
const StagingPage = lazy(() => import('./pages/StagingPage'));
const SyncQueuePage = lazy(() => import('./pages/SyncQueuePage'));
const SyncHistoryPage = lazy(() => import('./pages/SyncHistoryPage'));
const JobsPage = lazy(() => import('./pages/JobsPage'));
const LogsPage = lazy(() => import('./pages/LogsPage'));
const ErrorsPage = lazy(() => import('./pages/ErrorsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const CostControlPage = lazy(() => import('./pages/CostControlPage'));
const SyncPage = lazy(() => import('./pages/SyncPage'));
const SchedulePage = lazy(() => import('./pages/SchedulePage'));
const ValidationPage = lazy(() => import('./pages/ValidationPage'));
const BannersPage = lazy(() => import('./pages/BannersPage'));
const SubmitOfferPromptPage = lazy(() => import('./pages/SubmitOfferPromptPage'));
const FeedbackPage = lazy(() => import('./pages/FeedbackPage'));
const SiteEffectsPage = lazy(() => import('./pages/SiteEffectsPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));

function RouteLoading() {
  return (
    <Box padding="xxl" textAlign="center">
      <Spinner size="large" />
    </Box>
  );
}

function withRouteSuspense(node: ReactNode) {
  return <Suspense fallback={<RouteLoading />}>{node}</Suspense>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<AppLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="runs" element={withRouteSuspense(<ScrapeRunsPage />)} />
        <Route path="runs/:id" element={withRouteSuspense(<ScrapeRunDetailPage />)} />
        <Route path="run-scraper" element={withRouteSuspense(<RunScraperPage />)} />
        <Route path="schedule" element={withRouteSuspense(<SchedulePage />)} />
        <Route path="offers" element={withRouteSuspense(<OffersPage />)} />
        <Route path="offers/:id/review" element={withRouteSuspense(<OfferReviewWorkspacePage />)} />
        <Route path="raw-evidence" element={withRouteSuspense(<RawEvidencePage />)} />
        <Route path="merchants" element={withRouteSuspense(<MerchantsPage />)} />
        <Route path="merchants/:id" element={withRouteSuspense(<MerchantDetailPage />)} />
        <Route path="branches" element={withRouteSuspense(<BranchesPage />)} />
        <Route path="duplicates" element={withRouteSuspense(<DuplicateDetectionPage />)} />
        <Route path="review-queue" element={withRouteSuspense(<ReviewQueuePage />)} />
        <Route path="validation" element={withRouteSuspense(<ValidationPage />)} />
        <Route path="llm-validation" element={withRouteSuspense(<LlmValidationPage />)} />
        <Route path="rules" element={withRouteSuspense(<RulesPage />)} />
        <Route path="bank-parser-rules" element={withRouteSuspense(<BankParserRulesPage />)} />
        <Route path="geo-map" element={withRouteSuspense(<GeoMapPage />)} />
        <Route path="geo-unresolved" element={withRouteSuspense(<GeoUnresolvedPage />)} />
        <Route path="staging" element={withRouteSuspense(<StagingPage />)} />
        <Route path="sync-queue" element={withRouteSuspense(<SyncQueuePage />)} />
        <Route path="sync-history" element={withRouteSuspense(<SyncHistoryPage />)} />
        <Route path="jobs" element={withRouteSuspense(<JobsPage />)} />
        <Route path="logs" element={withRouteSuspense(<LogsPage />)} />
        <Route path="errors" element={withRouteSuspense(<ErrorsPage />)} />
        <Route path="settings" element={withRouteSuspense(<SettingsPage />)} />
        <Route path="cost-control" element={withRouteSuspense(<CostControlPage />)} />
        <Route path="budget" element={withRouteSuspense(<CostControlPage />)} />
        <Route path="sync" element={withRouteSuspense(<SyncPage />)} />
        <Route path="banners" element={withRouteSuspense(<BannersPage />)} />
        <Route path="submit-offer-prompt" element={withRouteSuspense(<SubmitOfferPromptPage />)} />
        <Route path="feedback" element={withRouteSuspense(<FeedbackPage />)} />
        <Route path="site-effects" element={withRouteSuspense(<SiteEffectsPage />)} />
        <Route path="notifications" element={withRouteSuspense(<NotificationsPage />)} />
        <Route path="*" element={withRouteSuspense(<OverviewPage />)} />
      </Route>
    </Routes>
  );
}
