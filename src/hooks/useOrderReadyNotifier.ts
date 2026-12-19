import { useCallback, useEffect, useRef, useState } from 'react';
import type { OrderReceipt } from '../types/order';

export type BrowserNotificationState = NotificationPermission | 'unsupported';

const READY_AT_MS = 30 * 1000;

function getInitialPermission(): BrowserNotificationState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export function useOrderReadyNotifier(
  activeOrder: OrderReceipt | null,
  onOrderReady?: (orderCode: string) => void
) {
  const [permission, setPermission] = useState<BrowserNotificationState>(getInitialPermission);
  const [alertsEnabled, setAlertsEnabled] = useState<boolean>(
    () => getInitialPermission() === 'granted'
  );

  const sawUnreadyRef = useRef<Set<string>>(new Set());
  const notifiedOrdersRef = useRef<Set<string>>(new Set());
  const titleAlertActiveRef = useRef(false);
  const originalTitleRef = useRef<string>(
    typeof document !== 'undefined'
      ? document.title
      : 'Cafe de Bella — Where Coffee Meets Connection'
  );

  const restoreTitle = useCallback(() => {
    if (titleAlertActiveRef.current) {
      document.title = originalTitleRef.current;
      titleAlertActiveRef.current = false;
    }
  }, []);

  useEffect(() => {
    const handleFocusOrVisible = () => {
      if (!document.hidden) {
        restoreTitle();
      }
    };
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    return () => {
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
      restoreTitle();
    };
  }, [restoreTitle]);

  const requestPermission = useCallback(async (): Promise<BrowserNotificationState> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported';
    }

    if (window.Notification.permission === 'granted') {
      setPermission('granted');
      setAlertsEnabled(true);
      return 'granted';
    }

    try {
      const result = await window.Notification.requestPermission();
      setPermission(result);
      setAlertsEnabled(result === 'granted');
      return result;
    } catch {
      const current = getInitialPermission();
      setPermission(current);
      setAlertsEnabled(current === 'granted');
      return current;
    }
  }, []);

  useEffect(() => {
    if (!activeOrder) return;

    const orderCode = activeOrder.orderCode;
    const createdMs = new Date(activeOrder.createdAt).getTime();

    const isOrderReadyNow = () =>
      activeOrder.status === 'Ready' || Date.now() - createdMs >= READY_AT_MS;

    if (!isOrderReadyNow()) {
      sawUnreadyRef.current.add(orderCode);
    }

    const triggerReadyNotification = () => {
      if (notifiedOrdersRef.current.has(orderCode)) return;
      if (!sawUnreadyRef.current.has(orderCode)) return;

      notifiedOrdersRef.current.add(orderCode);
      onOrderReady?.(orderCode);

      const readyLabel =
        activeOrder.serviceMode === 'pickup'
          ? 'Ready for Pickup'
          : activeOrder.serviceMode === 'delivery'
            ? 'Out for Delivery'
            : 'Ready at Table';

      if (document.hidden) {
        document.title = `${readyLabel} (${orderCode}) — Cafe de Bella`;
        titleAlertActiveRef.current = true;
      }

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted' &&
        alertsEnabled
      ) {
        try {
          const notification = new window.Notification(`Cafe de Bella · ${readyLabel}`, {
            body:
              activeOrder.serviceMode === 'delivery'
                ? `Order ${orderCode} for ${activeOrder.customerName} is out for delivery (${activeOrder.pickupTimeOrTable}).`
                : `Order ${orderCode} for ${activeOrder.customerName} is ready at ${activeOrder.pickupTimeOrTable}.`,
            tag: `cafe-de-bella-${orderCode}`,
          });
          notification.onclick = () => {
            window.focus();
            restoreTitle();
            notification.close();
          };
        } catch {
          // Ignore environments where Notification constructor is restricted (e.g. strict iframes)
        }
      }
    };

    if (isOrderReadyNow()) {
      triggerReadyNotification();
      return;
    }

    const checkAndNotify = () => {
      if (isOrderReadyNow()) {
        triggerReadyNotification();
        return true;
      }
      return false;
    };

    const timer = window.setInterval(() => {
      if (checkAndNotify()) {
        window.clearInterval(timer);
      }
    }, 1000);

    document.addEventListener('visibilitychange', checkAndNotify);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkAndNotify);
    };
  }, [activeOrder, alertsEnabled, onOrderReady, restoreTitle]);

  return {
    permission,
    alertsEnabled,
    setAlertsEnabled,
    requestPermission,
  };
}
