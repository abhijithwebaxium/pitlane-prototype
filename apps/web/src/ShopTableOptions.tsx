import { WorkspaceSelect } from './WorkspaceSelect';
import { AppIcon } from './AppIcon';
import { Button } from './animated-ui';
import type { Shop } from './api';
import { SearchField } from './workspace-ui';

const countFields = { jobs: 'Jobs', memberships: 'Members', customers: 'Customers' } as const;
type CountField = keyof typeof countFields;
type Operator = 'gte' | 'lte' | 'eq';
type Condition = { id: number; field: CountField; operator: Operator; value: string };

export type ShopTableOptions = {
  search: string;
  status: string;
  match: 'all' | 'any';
  conditions: Condition[];
  sort: 'name' | 'slug' | 'status' | CountField;
  direction: 'asc' | 'desc';
};

export const defaults: ShopTableOptions = {
  search: '', status: '', match: 'all',
  conditions: [{ id: 0, field: 'jobs', operator: 'gte', value: '' }],
  sort: 'name', direction: 'asc',
};

const comparisons: Record<Operator, (count: number, value: number) => boolean> = {
  gte: (count, value) => count >= value,
  lte: (count, value) => count <= value,
  eq: (count, value) => count === value,
};

export function selectShops(shops: Shop[], options: ShopTableOptions) {
  const query = options.search.trim().toLowerCase();
  const conditions = options.conditions.filter(condition => condition.value !== '');
  const { sort, direction } = options;

  return shops.filter(shop => {
    if (query && ![shop.name, shop.slug].some(text => text.toLowerCase().includes(query))) return false;
    const matches = conditions.map(condition => {
      const count = shop._count?.[condition.field];
      return count != null && comparisons[condition.operator](count, Number(condition.value));
    });
    if (options.status) matches.push(shop.status === options.status);
    return matches.length === 0 || (options.match === 'all' ? matches.every(Boolean) : matches.some(Boolean));
  }).sort((a, b) => {
    const order = direction === 'asc' ? 1 : -1;
    if (sort === 'name' || sort === 'slug' || sort === 'status') {
      return order * a[sort].localeCompare(b[sort]) || a.name.localeCompare(b.name);
    }
    const first = a._count?.[sort];
    const second = b._count?.[sort];
    if (first == null || second == null) return Number(first == null) - Number(second == null) || a.name.localeCompare(b.name);
    return order * (first - second) || a.name.localeCompare(b.name);
  });
}

export function ShopTableOptionsPanel({ draft, onChange, onApply }: {
  draft: ShopTableOptions;
  onChange: (options: ShopTableOptions) => void;
  onApply: () => void;
}) {
  const update = (patch: Partial<ShopTableOptions>) => onChange({ ...draft, ...patch });
  const updateCondition = (id: number, patch: Partial<Condition>) => {
    update({ conditions: draft.conditions.map(condition => condition.id === id ? { ...condition, ...patch } : condition) });
  };
  const numericSort = draft.sort in countFields;

  return (
    <form className="shopTableOptions" aria-label="Table options" onSubmit={event => { event.preventDefault(); onApply(); }}>
      <label className="shopTableSearch">
        <span className="shopTableOptionsLabel">Search</span>
        <SearchField aria-label="Shop name or slug" placeholder="Shop name or slug" value={draft.search} onChange={event => update({ search: event.target.value })} />
      </label>

      <fieldset>
        <legend className="shopTableOptionsLabel">Filters</legend>
        <div className="filterPills shopTableMatch" role="group" aria-label="Match conditions">
          {(['all', 'any'] as const).map(match => (
            <Button key={match} type="button" className={`filterPill${draft.match === match ? ' active' : ''}`}
              aria-pressed={draft.match === match} onClick={() => update({ match })}>{match === 'all' ? 'All' : 'Any'}</Button>
          ))}
        </div>
        <label className="shopTableStatus">Status
          <WorkspaceSelect value={draft.status} onValueChange={value => update({ status: value })}>
            <option value="">Any status</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="DRAFT">Draft</option>
          </WorkspaceSelect>
        </label>
        {draft.conditions.map((condition, index) => (
          <div className="shopTableCondition" key={condition.id}>
            <WorkspaceSelect aria-label={`Condition ${index + 1} field`} value={condition.field} onValueChange={value => updateCondition(condition.id, { field: value as CountField })}>
              {Object.entries(countFields).map(([field, label]) => <option key={field} value={field}>{label}</option>)}
            </WorkspaceSelect>
            <WorkspaceSelect aria-label={`Condition ${index + 1} comparison`} value={condition.operator} onValueChange={value => updateCondition(condition.id, { operator: value as Operator })}>
              <option value="gte">At least</option><option value="lte">At most</option><option value="eq">Exactly</option>
            </WorkspaceSelect>
            <input aria-label={`Condition ${index + 1} count`} type="number" min={0} step={1} placeholder="e.g. 1" value={condition.value}
              onChange={event => updateCondition(condition.id, { value: event.target.value })} />
            <Button type="button" className="btn-icon" aria-label={`Remove condition ${index + 1}`}
              onClick={() => update({ conditions: draft.conditions.filter(item => item.id !== condition.id) })}><AppIcon name="x" size={13} /></Button>
          </div>
        ))}
        <Button type="button" className="shopTableAddCondition" onClick={() => update({
          conditions: [...draft.conditions, { id: Math.max(-1, ...draft.conditions.map(item => item.id)) + 1, field: 'jobs', operator: 'gte', value: '' }],
        })}><AppIcon name="plus" /> Add condition</Button>
      </fieldset>

      <fieldset>
        <legend className="shopTableOptionsLabel">Sorting</legend>
        <div className="shopTableSort">
          <WorkspaceSelect aria-label="Sort by" value={draft.sort} onValueChange={value => update({ sort: value as ShopTableOptions['sort'] })}>
            <option value="name">Shop name</option>
            <option value="slug">Slug</option>
            <option value="status">Status</option>
            {Object.entries(countFields).map(([field, label]) => <option key={field} value={field}>{label}</option>)}
          </WorkspaceSelect>
          <WorkspaceSelect aria-label="Sort direction" value={draft.direction} onValueChange={value => update({ direction: value as ShopTableOptions['direction'] })}>
            <option value="asc">{numericSort ? 'Low to high' : 'A to Z'}</option>
            <option value="desc">{numericSort ? 'High to low' : 'Z to A'}</option>
          </WorkspaceSelect>
        </div>
      </fieldset>

      <footer>
        <Button type="button" className="btn-ghost" onClick={() => onChange(defaults)}>Reset</Button>
        <Button type="submit" className="btn-primary">Apply</Button>
      </footer>
    </form>
  );
}
