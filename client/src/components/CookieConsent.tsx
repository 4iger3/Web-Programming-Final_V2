import React, { useEffect, useRef, useState } from 'react';

const COOKIE_PREFERENCES_KEY = 'azure-helm-cookie-preferences';

interface CookiePreferences {
  essential: true;
  functional: boolean;
  analytics: boolean;
}

interface CookieConsentProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const readPreferences = (): CookiePreferences | null => {
  try {
    const stored = window.localStorage.getItem(COOKIE_PREFERENCES_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as Partial<CookiePreferences>;
    return {
      essential: true,
      functional: Boolean(parsed.functional),
      analytics: Boolean(parsed.analytics),
    };
  } catch {
    return null;
  }
};

export const CookieConsent: React.FC<CookieConsentProps> = ({ open, onOpenChange }) => {
  const [visible, setVisible] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [functional, setFunctional] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setVisible(readPreferences() === null);
  }, []);

  useEffect(() => {
    if (open) {
      const preferences = readPreferences();
      setFunctional(preferences?.functional ?? false);
      setAnalytics(preferences?.analytics ?? false);
      setCustomizing(true);
      setVisible(true);
    }
  }, [open]);

  useEffect(() => {
    if (!visible) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panelRef.current?.focus();
    return () => {
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [visible, customizing]);

  const savePreferences = (preferences: CookiePreferences) => {
    window.localStorage.setItem(COOKIE_PREFERENCES_KEY, JSON.stringify(preferences));
    setFunctional(preferences.functional);
    setAnalytics(preferences.analytics);
    setVisible(false);
    setCustomizing(false);
    onOpenChange(false);
  };

  if (!visible) return null;

  return (
    <aside
      ref={panelRef}
      className="cookie-consent"
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-consent-title"
      tabIndex={-1}
    >
      <div className="cookie-consent__content">
        <h2 id="cookie-consent-title">Cookie preferences</h2>
        {!customizing ? (
          <>
            <p>
              We use essential browser storage for sessions and security. Optional cookies are not
              used until you enable them.
            </p>
            <div className="cookie-consent__actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => savePreferences({ essential: true, functional: false, analytics: false })}
              >
                Essential only
              </button>
              <button type="button" className="btn btn--outline" onClick={() => setCustomizing(true)}>
                Customize
              </button>
              <button
                type="button"
                className="btn btn--gold"
                onClick={() => savePreferences({ essential: true, functional: true, analytics: true })}
              >
                Accept all
              </button>
            </div>
          </>
        ) : (
          <>
            <p>Choose optional browser preferences. You can change these choices at any time.</p>
            <div className="cookie-consent__options">
              <label>
                <input type="checkbox" checked disabled />
                <span>
                  <strong>Essential</strong>
                  <small>Required for authentication, sessions and security.</small>
                </span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={functional}
                  onChange={(event) => setFunctional(event.target.checked)}
                />
                <span>
                  <strong>Functional</strong>
                  <small>Remembers optional interface preferences.</small>
                </span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(event) => setAnalytics(event.target.checked)}
                />
                <span>
                  <strong>Analytics</strong>
                  <small>Allows anonymous usage measurement. Not currently enabled.</small>
                </span>
              </label>
            </div>
            <div className="cookie-consent__actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => savePreferences({ essential: true, functional, analytics })}
              >
                Save preferences
              </button>
              {open && (
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => {
                    setVisible(false);
                    setCustomizing(false);
                    onOpenChange(false);
                  }}
                >
                  Close
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
