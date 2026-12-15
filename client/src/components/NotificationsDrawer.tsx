import React, { useRef } from 'react';
import { Bell, Check, X } from 'lucide-react';
import type { UserNotification } from '../api/client';
import { useDialogFocus } from '../hooks/useDialogFocus';

interface NotificationsDrawerProps {
  notifications: UserNotification[];
  onClose: () => void;
  onMarkRead: (notificationId: number) => void;
  actionError?: string | null;
  readingIds?: Set<number>;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  notifications,
  onClose,
  onMarkRead,
  actionError,
  readingIds,
}) => (
  <NotificationsDialog
    notifications={notifications}
    onClose={onClose}
    onMarkRead={onMarkRead}
    actionError={actionError}
    readingIds={readingIds}
  />
);

const NotificationsDialog: React.FC<NotificationsDrawerProps> = ({
  notifications,
  onClose,
  onMarkRead,
  actionError,
  readingIds,
}) => {
  const dialogRef = useRef<HTMLElement>(null);
  useDialogFocus(dialogRef, true, onClose);

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        ref={dialogRef}
        className="bookings-drawer notifications-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="bookings-drawer__header">
          <div>
            <h2>Yacht notifications</h2>
            <p>Availability updates and release reminders</p>
          </div>
          <button type="button" className="btn btn--outline" aria-label="Close notifications" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="bookings-drawer__body">
          {actionError && <p className="drawer-error" role="alert">{actionError}</p>}
          {notifications.length === 0 ? (
            <div className="empty-state">
              <Bell size={28} color="#64748b" />
              <p>No due notifications yet. Subscribe to an occupied yacht to get updates.</p>
            </div>
          ) : notifications.map((notification) => (
            <article className="notification-item" key={notification.id}>
              <div className="notification-item__top">
                <strong>{notification.title}</strong>
                {!notification.read && (
                  <button
                    type="button"
                    className="btn btn--outline"
                    disabled={readingIds?.has(notification.id)}
                    aria-busy={readingIds?.has(notification.id) ?? false}
                    onClick={() => onMarkRead(notification.id)}
                    aria-label={`Mark ${notification.title} as read`}
                  >
                    {readingIds?.has(notification.id) ? 'Saving…' : <Check size={14} />}
                  </button>
                )}
              </div>
              <p>{notification.message}</p>
              <time dateTime={notification.scheduledFor}>
                {new Date(notification.scheduledFor).toLocaleString()}
              </time>
            </article>
          ))}
        </div>
      </aside>
    </div>
  );
};
