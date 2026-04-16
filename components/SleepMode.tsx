'use client';

import { useEffect, useRef } from 'react';

const IDLE_MS = 5000;
const SLEEP_TRANSITION = '--bg 30s linear, --fg 30s linear';
const WAKE_TRANSITION = '--bg 2s ease, --fg 2s ease';
const WAKE_CLEAR_MS = 2000;

const EVENT_OPTS: AddEventListenerOptions = { passive: true };
const ACTIVITY_EVENTS: (keyof WindowEventMap)[] = [
  'pointerdown',
  'pointermove',
  'keydown',
  'scroll',
  'wheel',
  'touchstart',
];

/**
 * After 5s without input, fades theme to sleep colors over 30s.
 * Any pointer / scroll / key activity exits sleep and fades back in 2s.
 * Disabled when `prefers-reduced-motion: reduce`.
 */
export function SleepMode() {
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wakeClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) return;

    const html = document.documentElement;

    const clearWakeTimer = () => {
      if (wakeClearRef.current !== null) {
        clearTimeout(wakeClearRef.current);
        wakeClearRef.current = null;
      }
    };

    const clearIdleTimer = () => {
      if (idleTimerRef.current !== null) {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };

    const removeActivityListeners = (handler: () => void) => {
      for (const ev of ACTIVITY_EVENTS) {
        window.removeEventListener(ev, handler, EVENT_OPTS);
      }
    };

    const scheduleIdle = () => {
      clearIdleTimer();
      idleTimerRef.current = setTimeout(() => {
        idleTimerRef.current = null;
        clearWakeTimer();
        html.style.transition = SLEEP_TRANSITION;
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            html.classList.add('sleep-mode');
          });
        });
      }, IDLE_MS);
    };

    const wake = () => {
      if (!html.classList.contains('sleep-mode')) return;
      clearIdleTimer();
      clearWakeTimer();
      html.style.transition = WAKE_TRANSITION;
      html.classList.remove('sleep-mode');
      wakeClearRef.current = setTimeout(() => {
        wakeClearRef.current = null;
        html.style.transition = '';
        scheduleIdle();
      }, WAKE_CLEAR_MS);
    };

    const onActivity = () => {
      if (html.classList.contains('sleep-mode')) {
        wake();
        return;
      }
      scheduleIdle();
    };

    for (const ev of ACTIVITY_EVENTS) {
      window.addEventListener(ev, onActivity, EVENT_OPTS);
    }

    scheduleIdle();

    const onReduceChange = () => {
      if (!mq.matches) return;
      clearIdleTimer();
      clearWakeTimer();
      removeActivityListeners(onActivity);
      html.classList.remove('sleep-mode');
      html.style.transition = '';
    };

    mq.addEventListener('change', onReduceChange);

    return () => {
      mq.removeEventListener('change', onReduceChange);
      clearIdleTimer();
      clearWakeTimer();
      removeActivityListeners(onActivity);
      html.classList.remove('sleep-mode');
      html.style.transition = '';
    };
  }, []);

  return null;
}
