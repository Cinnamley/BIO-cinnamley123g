import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="pwa-offline-pill" role="status" aria-live="polite">
      <span className="pwa-offline-dot" aria-hidden="true" />
      <span>Offline Mode · Playing cached Observatory assets</span>
    </div>
  );
}
