import type { ComponentProps, ReactNode } from 'react';
import { Root as Tabs, Content as TabsContent, List as TabsList, Trigger as TabsTrigger } from '@animate-ui/react/primitives/radix-ui/tabs';
import { AnimatedSurface } from './animated-ui';
import { AppIcon } from './AppIcon';

export function MetricStrip({ children, label, className = '' }: {
  children: ReactNode;
  label: string;
  className?: string;
}) {
  return <AnimatedSurface className={`metricStrip ${className}`} role="group" aria-label={label}>{children}</AnimatedSurface>;
}

export function Metric({ icon, value, label, active = false }: {
  icon?: ReactNode;
  value: ReactNode;
  label: string;
  active?: boolean;
}) {
  return (
    <div className="metricStripItem">
      {active && <span className="healthDot healthDot-green" aria-hidden="true" />}
      {icon && <span className="metricStripIcon" aria-hidden="true">{icon}</span>}
      <div><strong>{value}</strong><span>{label}</span></div>
    </div>
  );
}

export function SearchField(props: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <span className="workspaceSearchField">
      <span className="workspaceSearchIcon"><AppIcon name="search" /></span>
      <input {...props} type="search" />
    </span>
  );
}

export function DataTable({ children, className, footer, ...props }: ComponentProps<'table'> & { footer?: ReactNode }) {
  return (
    <div className="dataTableFrame">
      <div className="tableWrap"><table {...props} className={className ? `dt ${className}` : 'dt'}>{children}</table></div>
      {footer && <footer className="dataTableFooter">{footer}</footer>}
    </div>
  );
}

export function WorkspaceTabs<T extends string>({ value, onChange, items, label, actions, children }: {
  value: T;
  onChange: (value: T) => void;
  items: ReadonlyArray<{ value: T; label: ReactNode }>;
  label: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Tabs value={value} onValueChange={next => {
      const item = items.find(option => option.value === next);
      if (item) onChange(item.value);
    }}>
      <div className="workspaceTabBar">
        <div className="workspaceTabScroll">
          <TabsList className="workspaceTabList" aria-label={label}>
            {items.map(item => (
              <TabsTrigger key={item.value} type="button" className="workspaceTabTrigger" value={item.value}>{item.label}</TabsTrigger>
            ))}
          </TabsList>
        </div>
        {actions && <div className="workspaceTabActions">{actions}</div>}
      </div>
      {items.map(item => (
        <TabsContent key={item.value} value={item.value}>
          {item.value === value && children}
        </TabsContent>
      ))}
    </Tabs>
  );
}
