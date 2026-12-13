import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  /** Compact style inside Cinema Tuning settings row */
  variant?: 'settings' | 'compact';
  onActionComplete?: () => void;
}

export function PWAInstallButton({
  variant = 'settings',
  onActionComplete,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showManualHint, setShowManualHint] = useState(false);

  if (isInstalled) {
    if (variant === 'settings') {
      return (
        <div className="prefs-row">
          <span className="prefs-row-label">App Mode</span>
          <span className="prefs-row-meta">Installed · Standalone</span>
        </div>
      );
    }
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
      onActionComplete?.();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }
    setShowManualHint((prev) => !prev);
  };

  if (variant === 'compact') {
    if (!isInstallable && !isIOS) return null;
    return (
      <>
        <button
          type="button"
          className="top-action-btn pwa-install-trigger"
          id="btnInstallPwaTop"
          onClick={handleInstallClick}
          title={isIOS ? 'Add NEODITRONIX to iPhone / iPad Home Screen' : 'Install NEODITRONIX Observatory App'}
        >
          {isIOS ? 'Add App' : 'Install App'}
        </button>
        {showIOSGuide && (
          <IOSInstallModal onClose={() => setShowIOSGuide(false)} />
        )}
      </>
    );
  }

  return (
    <>
      <div className="prefs-row">
        <span className="prefs-row-label">Install App (PWA)</span>
        <button
          type="button"
          className={`prefs-ctrl-btn${isInstallable ? ' active' : ''}`}
          id="btnInstallPwa"
          onClick={handleInstallClick}
        >
          {isInstallable ? 'Install Now' : isIOS ? 'iOS Guide' : 'Add to Home'}
        </button>
      </div>
      {showManualHint && !isInstallable && !isIOS && (
        <div className="pwa-inline-hint" role="note">
          Open your browser menu (⋮) and choose <strong>Install app</strong> or{' '}
          <strong>Add to Home screen</strong> for fullscreen standalone playback.
        </div>
      )}
      {showIOSGuide && (
        <IOSInstallModal onClose={() => setShowIOSGuide(false)} />
      )}
    </>
  );
}

function IOSInstallModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="pwa-ios-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Install NEODITRONIX on iOS"
      onClick={onClose}
    >
      <div className="pwa-ios-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pwa-ios-modal-head">
          <div>
            <div className="filter-studio-title">Install on iPhone / iPad</div>
            <div className="filter-studio-sub">Run Observatory fullscreen like a native app</div>
          </div>
          <button
            type="button"
            className="filter-studio-close"
            onClick={onClose}
            aria-label="Close iOS install guide"
          >
            ✕
          </button>
        </div>
        <ol className="pwa-ios-steps">
          <li>
            Tap the <strong>Share</strong> icon in Safari&apos;s bottom toolbar.
          </li>
          <li>
            Scroll down and tap <strong>Add to Home Screen</strong>.
          </li>
          <li>
            Tap <strong>Add</strong> — Observatory will open fullscreen with lock-screen audio controls.
          </li>
        </ol>
        <button type="button" className="pwa-ios-done-btn" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}
