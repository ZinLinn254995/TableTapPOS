import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  /** 'modal' = bottom sheet on phone, centered card on sm+; 'drawer' = bottom sheet on phone, right side drawer on sm+ */
  desktopVariant?: 'modal' | 'drawer';
  /** Width constraint on sm+ viewports (e.g. 'sm:max-w-lg') */
  maxWidthClass?: string;
  /** Top drag handle visual style */
  handleStyle?: 'bar' | 'overlay' | 'none';
  /** Extra classes applied to the sheet container */
  panelClassName?: string;
  /** Accessible dialog label */
  ariaLabel?: string;
  children: ReactNode;
}

// Ref-counted body scroll & background touch lock so nested or sequential sheets never jump or leak touches
let activeLockCount = 0;
let savedScrollY = 0;
let unlockTimer: number | null = null;

function lockBackgroundInteraction() {
  if (unlockTimer !== null) {
    window.clearTimeout(unlockTimer);
    unlockTimer = null;
  }

  activeLockCount += 1;
  if (activeLockCount > 1) return;

  savedScrollY = window.scrollY || window.pageYOffset || 0;

  const html = document.documentElement;
  const body = document.body;
  const root = document.getElementById('root');

  html.style.overflow = 'hidden';
  html.style.overscrollBehavior = 'none';

  body.style.position = 'fixed';
  body.style.top = `-${savedScrollY}px`;
  body.style.left = '0';
  body.style.right = '0';
  body.style.width = '100%';
  body.style.overflow = 'hidden';
  body.style.overscrollBehavior = 'none';

  if (root) {
    root.style.pointerEvents = 'none';
    root.setAttribute('aria-hidden', 'true');
  }
}

function unlockBackgroundInteraction() {
  activeLockCount = Math.max(0, activeLockCount - 1);
  if (activeLockCount > 0) return;

  const html = document.documentElement;
  const body = document.body;
  const root = document.getElementById('root');
  const restoreY = savedScrollY;

  html.style.overflow = '';
  html.style.overscrollBehavior = '';
  html.style.scrollBehavior = 'auto';

  body.style.position = '';
  body.style.top = '';
  body.style.left = '';
  body.style.right = '';
  body.style.width = '';
  body.style.overflow = '';
  body.style.overscrollBehavior = '';

  window.scrollTo(0, restoreY);
  html.style.scrollBehavior = '';

  // Brief pointer-events hold on #root prevents ghost touch/tap bleed onto elements behind the sheet
  unlockTimer = window.setTimeout(() => {
    unlockTimer = null;
    if (activeLockCount === 0 && root) {
      root.style.pointerEvents = '';
      root.removeAttribute('aria-hidden');
    }
  }, 80);
}

function findScrollableAncestor(target: EventTarget | null, boundary: HTMLElement): HTMLElement | null {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== boundary) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      node.scrollHeight > node.clientHeight + 1
    ) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

function isInteractiveFormControl(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest('input, textarea, select, option'));
}

export function BottomSheet({
  open,
  onClose,
  desktopVariant = 'modal',
  maxWidthClass = 'sm:max-w-lg',
  handleStyle = 'bar',
  panelClassName = '',
  ariaLabel,
  children,
}: BottomSheetProps) {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const isClosingRef = useRef(false);
  const pointerDownOnBackdropRef = useRef(false);

  onCloseRef.current = onClose;

  const animateClose = useCallback(() => {
    if (isClosingRef.current) return;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;

    if (!panel || !backdrop) {
      onCloseRef.current();
      return;
    }

    const isDesktopDrawer = desktopVariant === 'drawer' && window.innerWidth >= 640;
    isClosingRef.current = true;
    panel.style.animation = 'none';
    panel.style.transition = 'transform 210ms cubic-bezier(0.32, 0.72, 0, 1)';
    panel.style.transform = isDesktopDrawer
      ? 'translate3d(100%, 0, 0)'
      : 'translate3d(0, 100%, 0)';
    backdrop.style.transition = 'opacity 190ms ease-out';
    backdrop.style.opacity = '0';

    window.setTimeout(() => {
      isClosingRef.current = false;
      onCloseRef.current();
    }, 200);
  }, [desktopVariant]);

  // Lock background scroll & touch interaction whenever open
  useEffect(() => {
    if (!open) return;
    isClosingRef.current = false;
    lockBackgroundInteraction();
    return () => {
      unlockBackgroundInteraction();
    };
  }, [open]);

  // Escape key closes the dialog cleanly
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  // Prevent touchmove on backdrop itself from scrolling/rubber-banding underlying page
  useEffect(() => {
    if (!open) return;
    const backdrop = backdropRef.current;
    const panel = panelRef.current;
    if (!backdrop || !panel) return;

    const handleBackdropTouchMove = (e: TouchEvent) => {
      if (e.target instanceof Node && !panel.contains(e.target)) {
        e.preventDefault();
      }
    };

    backdrop.addEventListener('touchmove', handleBackdropTouchMove, { passive: false });
    return () => {
      backdrop.removeEventListener('touchmove', handleBackdropTouchMove);
    };
  }, [open]);

  // Native 60fps swipe/drag-down-to-close (supports touch everywhere + mouse drag on handle)
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!panel || !backdrop) return;

    type DragMode = 'idle' | 'pending' | 'dragging' | 'scrolling';
    const drag = {
      mode: 'idle' as DragMode,
      startX: 0,
      startY: 0,
      lastY: 0,
      lastTime: 0,
      currentDy: 0,
      velocityY: 0,
      startedInHandle: false,
      scrollableEl: null as HTMLElement | null,
    };

    const isVerticalDragAllowed = () => {
      if (desktopVariant === 'drawer' && window.innerWidth >= 640) return false;
      return true;
    };

    const applyDragOffset = (dy: number) => {
      const offsetY = dy >= 0 ? dy : Math.max(-18, dy * 0.14);
      panel.style.animation = 'none';
      panel.style.transition = 'none';
      panel.style.transform = `translate3d(0, ${offsetY}px, 0)`;

      const sheetHeight = Math.max(240, panel.offsetHeight || 400);
      const progress = Math.min(1, Math.max(0, offsetY / (sheetHeight * 0.85)));
      backdrop.style.transition = 'none';
      backdrop.style.opacity = String(1 - progress * 0.85);
    };

    const finishDrag = () => {
      if (drag.mode !== 'dragging') {
        drag.mode = 'idle';
        return;
      }

      const dy = drag.currentDy;
      const velocity = drag.velocityY;
      drag.mode = 'idle';

      const sheetHeight = panel.offsetHeight || 400;
      const dismissThreshold = Math.min(125, sheetHeight * 0.28);
      const shouldClose = dy > dismissThreshold || (dy > 36 && velocity > 0.42);

      if (shouldClose) {
        animateClose();
      } else {
        panel.style.transition = 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)';
        panel.style.transform = 'translate3d(0, 0, 0)';
        backdrop.style.transition = 'opacity 200ms ease-out';
        backdrop.style.opacity = '1';
        window.setTimeout(() => {
          if (panelRef.current && drag.mode === 'idle' && !isClosingRef.current) {
            panelRef.current.style.transition = '';
            panelRef.current.style.transform = '';
          }
          if (backdropRef.current && drag.mode === 'idle' && !isClosingRef.current) {
            backdropRef.current.style.transition = '';
            backdropRef.current.style.opacity = '';
          }
        }, 250);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (isClosingRef.current || e.touches.length !== 1 || !isVerticalDragAllowed()) return;
      const target = e.target;
      const startedInHandle = Boolean(
        target instanceof HTMLElement && target.closest('[data-sheet-drag-handle="true"]')
      );
      if (!startedInHandle && isInteractiveFormControl(target)) return;

      const touch = e.touches[0];
      drag.mode = 'pending';
      drag.startX = touch.clientX;
      drag.startY = touch.clientY;
      drag.lastY = touch.clientY;
      drag.lastTime = performance.now();
      drag.currentDy = 0;
      drag.velocityY = 0;
      drag.startedInHandle = startedInHandle;
      drag.scrollableEl = startedInHandle ? null : findScrollableAncestor(target, panel);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (drag.mode === 'idle' || drag.mode === 'scrolling' || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - drag.startX;
      const dy = touch.clientY - drag.startY;

      if (drag.mode === 'pending') {
        if (!drag.startedInHandle && Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 6) {
          drag.mode = 'scrolling';
          return;
        }
        if (dy < -4) {
          drag.mode = 'scrolling';
          return;
        }
        if (dy > 6) {
          const canPullDown =
            drag.startedInHandle || !drag.scrollableEl || drag.scrollableEl.scrollTop <= 1;
          if (canPullDown) {
            drag.mode = 'dragging';
          } else {
            drag.mode = 'scrolling';
            return;
          }
        } else {
          return;
        }
      }

      if (drag.mode === 'dragging') {
        e.preventDefault();
        const now = performance.now();
        const dt = now - drag.lastTime;
        if (dt > 0) {
          const instantV = (touch.clientY - drag.lastY) / dt;
          drag.velocityY = drag.velocityY * 0.4 + instantV * 0.6;
        }
        drag.lastY = touch.clientY;
        drag.lastTime = now;
        drag.currentDy = dy;
        applyDragOffset(dy);
      }
    };

    const onTouchEnd = () => {
      finishDrag();
    };

    // Mouse drag support on drag-handle zones (for desktop browsers & mobile preview testing)
    let mouseDragging = false;
    const onMouseDown = (e: MouseEvent) => {
      if (isClosingRef.current || e.button !== 0 || !isVerticalDragAllowed()) return;
      const target = e.target;
      const inHandle = Boolean(
        target instanceof HTMLElement && target.closest('[data-sheet-drag-handle="true"]')
      );
      if (!inHandle) return;
      if (target instanceof HTMLElement && target.closest('button, a, input, select, textarea')) {
        return;
      }

      mouseDragging = true;
      drag.mode = 'pending';
      drag.startX = e.clientX;
      drag.startY = e.clientY;
      drag.lastY = e.clientY;
      drag.lastTime = performance.now();
      drag.currentDy = 0;
      drag.velocityY = 0;
      drag.startedInHandle = true;
      drag.scrollableEl = null;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!mouseDragging) return;
      const dy = e.clientY - drag.startY;
      if (drag.mode === 'pending') {
        if (dy > 5) {
          drag.mode = 'dragging';
        } else {
          return;
        }
      }
      if (drag.mode === 'dragging') {
        e.preventDefault();
        const now = performance.now();
        const dt = now - drag.lastTime;
        if (dt > 0) {
          const instantV = (e.clientY - drag.lastY) / dt;
          drag.velocityY = drag.velocityY * 0.4 + instantV * 0.6;
        }
        drag.lastY = e.clientY;
        drag.lastTime = now;
        drag.currentDy = dy;
        applyDragOffset(dy);
      }
    };

    const onMouseUp = () => {
      if (!mouseDragging) return;
      mouseDragging = false;
      finishDrag();
    };

    panel.addEventListener('touchstart', onTouchStart, { passive: true });
    panel.addEventListener('touchmove', onTouchMove, { passive: false });
    panel.addEventListener('touchend', onTouchEnd, { passive: true });
    panel.addEventListener('touchcancel', onTouchEnd, { passive: true });
    panel.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      panel.removeEventListener('touchstart', onTouchStart);
      panel.removeEventListener('touchmove', onTouchMove);
      panel.removeEventListener('touchend', onTouchEnd);
      panel.removeEventListener('touchcancel', onTouchEnd);
      panel.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [open, desktopVariant, animateClose]);

  if (!open) return null;

  const backdropLayoutClass =
    desktopVariant === 'drawer'
      ? 'items-end sm:items-stretch sm:justify-end p-0'
      : 'items-end sm:items-center justify-center p-0 sm:p-4';

  const panelShapeClass =
    desktopVariant === 'drawer'
      ? `w-full ${maxWidthClass} max-h-[92dvh] sm:max-h-none sm:h-full rounded-t-[28px] sm:rounded-none border-t sm:border-t-0 sm:border-l border-[#E5E3DC] dark:border-white/[0.08] shadow-2xl`
      : `w-full ${maxWidthClass} max-h-[92dvh] rounded-t-[28px] sm:rounded-2xl border border-[#E5E3DC] dark:border-white/[0.08] shadow-2xl`;

  const sheetNode = (
    <div
      ref={backdropRef}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onPointerDown={(e) => {
        pointerDownOnBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && pointerDownOnBackdropRef.current) {
          animateClose();
        }
        pointerDownOnBackdropRef.current = false;
      }}
      className={`fixed inset-0 z-50 bg-[#0B0D11]/55 dark:bg-black/75 backdrop-blur-[4px] flex overscroll-none touch-none ${backdropLayoutClass}`}
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className={`relative bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] overflow-hidden flex flex-col animate-sheet-up overscroll-contain touch-pan-y will-change-transform ${panelShapeClass} ${panelClassName}`}
      >
        {handleStyle === 'bar' && (
          <div
            data-sheet-drag-handle="true"
            className="sm:hidden pt-3 pb-1.5 flex justify-center shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <div className="w-10 h-1 rounded-full bg-[#D8D4CA] dark:bg-white/20" />
          </div>
        )}

        {handleStyle === 'overlay' && (
          <div
            data-sheet-drag-handle="true"
            className="sm:hidden absolute left-1/2 -translate-x-1/2 top-0 z-20 w-28 pt-2.5 pb-4 flex justify-center touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <div className="w-10 h-1.5 rounded-full bg-white/90 shadow-sm" />
          </div>
        )}

        {children}
      </div>
    </div>
  );

  return createPortal(sheetNode, document.body);
}
