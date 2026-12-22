import { Activity } from './icons/activity';
import { Archive } from './icons/archive';
import { Bell } from './icons/bell';
import { Blocks } from './icons/blocks';
import { Calendar } from './icons/calendar';
import { ChartColumn } from './icons/chart-column';
import { Check } from './icons/check';
import { ChevronLeft } from './icons/chevron-left';
import { ChevronRight } from './icons/chevron-right';
import { CircleAlert } from './icons/circle-alert';
import { CircleCheck } from './icons/circle-check';
import { CircleX } from './icons/circle-x';
import { ClipboardList } from './icons/clipboard-list';
import { CreditCard } from './icons/credit-card';
import { Download } from './icons/download';
import { Ellipsis } from './icons/ellipsis';
import { Forklift } from './icons/forklift';
import { Hammer } from './icons/hammer';
import { House } from './icons/house';
import { Info } from './icons/info';
import { Layers } from './icons/layers';
import { LoaderCircle } from './icons/loader-circle';
import { LogOut } from './icons/log-out';
import { Mail } from './icons/mail';
import { MapPin } from './icons/map-pin';
import { MessageCircle } from './icons/message-circle';
import { Phone } from './icons/phone';
import { Plus } from './icons/plus';
import { RefreshCw } from './icons/refresh-cw';
import { Repeat } from './icons/repeat';
import { Search } from './icons/search';
import { Settings } from './icons/settings';
import { ShieldCheck } from './icons/shield-check';
import { ShoppingBag } from './icons/shopping-bag';
import { SlidersHorizontal } from './icons/sliders-horizontal';
import { Tag } from './icons/tag';
import { User } from './icons/user';
import { Users } from './icons/users';
import { Wallet } from './icons/wallet';
import { X } from './icons/x';

const icons = {
  'activity': Activity,
  'archive': Archive,
  'bell': Bell,
  'blocks': Blocks,
  'calendar': Calendar,
  'chart-column': ChartColumn,
  'check': Check,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'circle-alert': CircleAlert,
  'circle-check': CircleCheck,
  'circle-x': CircleX,
  'clipboard-list': ClipboardList,
  'credit-card': CreditCard,
  'download': Download,
  'ellipsis': Ellipsis,
  'forklift': Forklift,
  'hammer': Hammer,
  'house': House,
  'info': Info,
  'layers': Layers,
  'loader-circle': LoaderCircle,
  'log-out': LogOut,
  'mail': Mail,
  'map-pin': MapPin,
  'message-circle': MessageCircle,
  'phone': Phone,
  'plus': Plus,
  'refresh-cw': RefreshCw,
  'repeat': Repeat,
  'search': Search,
  'settings': Settings,
  'shield-check': ShieldCheck,
  'shopping-bag': ShoppingBag,
  'sliders-horizontal': SlidersHorizontal,
  'tag': Tag,
  'user': User,
  'users': Users,
  'wallet': Wallet,
  'x': X,
} as const;

export type AppIconName = keyof typeof icons;

export function AppIcon({ name, size = 16, loading = false }: { name: AppIconName; size?: number; loading?: boolean }) {
  const Icon = icons[name];
  return <Icon size={size} strokeWidth={1.75} className="appIcon" aria-hidden="true" focusable="false"
    animate={loading ? true : undefined} loop={loading ? true : undefined} />;
}
