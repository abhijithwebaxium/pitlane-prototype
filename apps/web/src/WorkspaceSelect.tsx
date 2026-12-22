import { Children, isValidElement, type ComponentProps, type ReactNode } from 'react';
import * as Select from '@animate-ui/react/primitives/radix-ui/select';
import { AppIcon } from './AppIcon';
import { Button } from './animated-ui';

// Radix reserves the empty string. Prefix values so empty filter options stay selectable.
const encode = (value: string | number) => `option:${value}`;

type OptionProps = { value?: string | number; disabled?: boolean; children?: ReactNode };
type WorkspaceSelectProps = Pick<ComponentProps<'select'>, 'id' | 'className' | 'style' | 'aria-label' | 'aria-labelledby' | 'name' | 'disabled' | 'required'> & {
  value?: string | number;
  defaultValue?: string | number;
  onValueChange: (value: string) => void;
  children: ReactNode;
};

export function WorkspaceSelect({ value, defaultValue, onValueChange, name, disabled, required, children, className, ...triggerProps }: WorkspaceSelectProps) {
  const options = Children.toArray(children).filter(isValidElement<OptionProps>);
  const optionValue = ({ props }: (typeof options)[number]) => props.value ?? Children.toArray(props.children).join('');
  const initialValue = defaultValue ?? (options[0] ? optionValue(options[0]) : undefined);
  const selected = options.some(option => String(optionValue(option)) === String(value));

  return (
    <Select.Root name={name} disabled={disabled} required={required}
      value={value === undefined ? undefined : selected ? encode(value) : ''}
      defaultValue={initialValue === undefined ? undefined : encode(initialValue)}
      onValueChange={next => onValueChange(next.slice('option:'.length))}>
      <Select.Trigger asChild>
        <Button {...triggerProps} type="button" className={`workspaceSelectTrigger ${className ?? ''}`}>
          <span className="workspaceSelectValue"><Select.Value /></span>
          <Select.Icon asChild><span className="workspaceSelectChevron"><AppIcon name="chevron-right" size={14} /></span></Select.Icon>
        </Button>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="workspaceSelectDropdown" position="popper" align="start" sideOffset={4} collisionPadding={12}>
          <Select.Viewport>
            {options.map(option => (
              <Select.Item key={option.key} value={encode(optionValue(option))} disabled={option.props.disabled} className="workspaceSelectOption">
                <Select.ItemText>{option.props.children}</Select.ItemText>
                <Select.ItemIndicator asChild>
                  <span aria-hidden="true"><AppIcon name="check" size={14} /></span>
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
