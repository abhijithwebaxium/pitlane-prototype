import { useRef, type ComponentProps, type ReactNode } from 'react';
import { AnimateIcon } from '@animate-ui/react/icons';
import { Button as MotionButton } from '@animate-ui/react/primitives/buttons/button';
import { Effect } from '@animate-ui/react/primitives/effects/effect';
import * as Dialog from '@animate-ui/react/primitives/radix-ui/dialog';
import { AppIcon } from './AppIcon';

export function Button(props: ComponentProps<typeof MotionButton>) {
  return (
    <AnimateIcon asChild animateOnHover animateOnTap>
      <MotionButton {...props} />
    </AnimateIcon>
  );
}

export function AnimatedSurface(props: ComponentProps<typeof Effect>) {
  return <Effect fade={{ initialOpacity: 0.85 }} transition={{ duration: 0.2 }} {...props} />;
}

export function CreateModal({ open, title, children, error, onClose, busy = false }: {
  open: boolean;
  title: string;
  children: ReactNode;
  error?: string;
  onClose: () => void;
  busy?: boolean;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  return (
    <Dialog.Root open={open} onOpenChange={next => { if (!next && !busy) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="createModalOverlay"
          transition={{ duration: 0.27, ease: [0.215, 0.61, 0.355, 1] }}
          exitTransition={{ duration: 0.19, ease: 'easeOut' }}
        />
        <Dialog.Content ref={dialogRef} className="createModal" from="top"
          aria-describedby={undefined}
          transition={{ type: 'spring', stiffness: 230, damping: 27, opacity: { duration: 0.22 } }}
          exitTransition={{ duration: 0.18, ease: 'easeIn' }}
          onInteractOutside={event => event.preventDefault()}
          onEscapeKeyDown={event => { if (busy) event.preventDefault(); }}
          onOpenAutoFocus={event => {
            const active = document.activeElement;
            previousFocus.current = active instanceof HTMLElement ? active : null;
            const firstField = dialogRef.current?.querySelector<HTMLElement>('input:not([type="hidden"]):enabled, button[role="combobox"]:enabled, select:not([aria-hidden="true"]):enabled, textarea:enabled');
            if (firstField) {
              event.preventDefault();
              firstField.focus();
            }
          }}
          onCloseAutoFocus={event => {
            const target = previousFocus.current;
            if (target?.isConnected) {
              event.preventDefault();
              target.focus();
            }
          }}
        >
          <header className="createModalHeader">
            <Dialog.Title asChild><h2>{title}</h2></Dialog.Title>
            <Dialog.Close asChild>
              <Button type="button" className="btn-ghost btn-icon" aria-label="Close dialog" disabled={busy}><AppIcon name="x" /></Button>
            </Dialog.Close>
          </header>
          {error && <p className="createModalError" role="alert">{error}</p>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
