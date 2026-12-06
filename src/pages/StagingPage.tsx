import { Navigate } from 'react-router-dom';

/**
 * Staging is folded into Review queue (view=staged). Keep the route so old
 * bookmarks and nav links land on the corrected triage list.
 */
export default function StagingPage() {
  return <Navigate to="/review-queue?view=staged" replace />;
}
