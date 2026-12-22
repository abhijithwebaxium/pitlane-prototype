import type { ReactNode } from 'react';
import { AnimateIcon } from '@animate-ui/react/icons';
import * as Dropdown from '@animate-ui/react/primitives/radix-ui/dropdown-menu';
import { Button } from './animated-ui';

export function ActionMenu({ label, trigger, className, children }: {
  label: string;
  trigger: ReactNode;
  className: string;
  children: ReactNode;
}) {
  return (
    <div className="rowMenu" onClick={event => event.stopPropagation()}>
      <Dropdown.Root modal={false}>
        <Dropdown.Trigger asChild>
          <Button type="button" className={className} aria-label={label}>{trigger}</Button>
        </Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Content className="rowMenuDropdown" align="end" sideOffset={6} collisionPadding={8}>
            {children}
          </Dropdown.Content>
        </Dropdown.Portal>
      </Dropdown.Root>
    </div>
  );
}

export function ActionMenuItem({ danger = false, onSelect, children }: {
  danger?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <AnimateIcon asChild animateOnHover animateOnTap>
      <Dropdown.Item className={danger ? 'rowMenuItem danger' : 'rowMenuItem'} onSelect={onSelect}>
        {children}
      </Dropdown.Item>
    </AnimateIcon>
  );
}
