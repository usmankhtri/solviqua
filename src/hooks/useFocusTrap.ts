import { useEffect, type RefObject } from 'react';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusableNodes(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true' && el.offsetParent !== null
  );
}

/**
 * Traps keyboard Tab/Shift+Tab focus inside an open modal, drawer, or popover,
 * closes on Escape, and restores focus to the trigger element on unmount/close.
 */
export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  active: boolean,
  onClose?: () => void
) {
  useEffect(() => {
    if (!active) return;

    const previousFocus = document.activeElement as HTMLElement | null;
    const container = containerRef.current;

    const rafId = requestAnimationFrame(() => {
      const target = containerRef.current;
      if (!target) return;
      if (!target.contains(document.activeElement)) {
        const nodes = getFocusableNodes(target);
        if (nodes.length > 0) {
          nodes[0].focus();
        } else {
          target.setAttribute('tabindex', '-1');
          target.focus();
        }
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
        return;
      }
      if (e.key !== 'Tab') return;
      const target = containerRef.current ?? container;
      const nodes = getFocusableNodes(target);
      if (nodes.length === 0) {
        e.preventDefault();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !target?.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !target?.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', handleKeyDown, true);
      if (previousFocus && document.contains(previousFocus) && typeof previousFocus.focus === 'function') {
        try {
          previousFocus.focus();
        } catch {
          // ignore unfocusable element
        }
      }
    };
  }, [active, containerRef, onClose]);
}
