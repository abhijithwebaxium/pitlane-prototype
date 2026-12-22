import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { AppearanceSettings } from '../AppearanceSettings';
import { isLoggedIn } from '../auth';
import { WorkspaceTabs } from '../workspace-ui';

export const Route = createFileRoute('/settings')({ component: SettingsPage });

const sections = [
  { value: 'appearance', label: 'Appearance', Panel: AppearanceSettings },
] as const;

function SettingsPage() {
  const [tab, setTab] = useState<typeof sections[number]['value']>(sections[0].value);
  const { Panel } = sections.find(section => section.value === tab) ?? sections[0];

  return (
    <>
      <header className="pageHead">
        <h1>Settings</h1>
        {!isLoggedIn() && <Link to="/login" className="btn">Back to sign in</Link>}
      </header>
      <WorkspaceTabs label="Settings sections" items={sections} value={tab} onChange={setTab}>
        <Panel />
      </WorkspaceTabs>
    </>
  );
}
