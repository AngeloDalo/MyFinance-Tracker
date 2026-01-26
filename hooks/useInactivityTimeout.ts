import { useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';

interface UseInactivityTimeoutOptions {
  timeoutMinutes?: number;
  onTimeout?: () => void;
  enabled?: boolean;
}

export const useInactivityTimeout = ({
  timeoutMinutes = 20,
  onTimeout,
  enabled = true,
}: UseInactivityTimeoutOptions = {}) => {
  const { signOut, profile } = useAuth();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  // Use profile timeout if available, otherwise use provided timeout
  const actualTimeout = profile?.inactivity_timeout ?? timeoutMinutes;
  const timeoutMs = actualTimeout * 60 * 1000;

  const handleTimeout = useCallback(async () => {
    if (onTimeout) {
      onTimeout();
    } else {
      await signOut();
    }
  }, [onTimeout, signOut]);

  const resetTimer = useCallback(() => {
    lastActivityRef.current = Date.now();

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    if (enabled) {
      timeoutRef.current = setTimeout(() => {
        handleTimeout();
      }, timeoutMs);
    }
  }, [enabled, handleTimeout, timeoutMs]);

  useEffect(() => {
    if (!enabled) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      return;
    }

    // Events that indicate user activity
    const activityEvents = [
      'mousedown',
      'mousemove',
      'keydown',
      'scroll',
      'touchstart',
      'click',
    ];

    // Throttle reset to avoid too many timer resets
    let throttleTimeout: NodeJS.Timeout | null = null;
    const throttledReset = () => {
      if (!throttleTimeout) {
        throttleTimeout = setTimeout(() => {
          resetTimer();
          throttleTimeout = null;
        }, 1000); // Throttle to once per second
      }
    };

    // Add event listeners
    activityEvents.forEach((event) => {
      document.addEventListener(event, throttledReset, { passive: true });
    });

    // Initialize timer
    resetTimer();

    // Cleanup
    return () => {
      activityEvents.forEach((event) => {
        document.removeEventListener(event, throttledReset);
      });

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      if (throttleTimeout) {
        clearTimeout(throttleTimeout);
      }
    };
  }, [enabled, resetTimer]);

  return {
    resetTimer,
    lastActivity: lastActivityRef.current,
  };
};
