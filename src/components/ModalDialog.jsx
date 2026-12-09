import React, { useEffect, useRef } from 'react';
import { IconClose } from './Icons';

/**
 * Accessible modal dialog powered by the native <dialog> top-layer element.
 */
export default function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  titleId = 'modal-dialog-title',
  children,
  maxWidthClass = 'max-w-xl',
}) {
  const dialogRef = useRef(null);
  const pointerDownOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const isOutsideRect = (e, el) => {
    const rect = el.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  const handlePointerDown = (e) => {
    if (!dialogRef.current) return;
    pointerDownOutsideRef.current = isOutsideRect(e, dialogRef.current);
  };

  const handlePointerUp = (e) => {
    if (!dialogRef.current) return;
    if (pointerDownOutsideRef.current && isOutsideRect(e, dialogRef.current)) {
      onClose();
    }
    pointerDownOutsideRef.current = false;
  };

  const handleCancel = (e) => {
    e.preventDefault();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className={`${maxWidthClass} w-full rounded-2xl`}
    >
      <div className="dialog-panel rounded-2xl border border-line bg-surface-card text-ink-primary shadow-modal overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-line bg-surface-muted/40">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-ink-primary">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-ink-secondary mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="btn-press p-1.5 rounded-xl text-ink-muted hover:text-ink-primary hover:bg-surface-muted"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 max-h-[78vh] overflow-y-auto">{children}</div>
      </div>
    </dialog>
  );
}
