import { BookOpen, Building2, ChartLine, CreditCard, FileText, History, LayoutDashboard, ListChecks, MessageCircle, MessagesSquare, School, Sparkles, Target, Users, type LucideIcon } from 'lucide-react';
import type { TextKey } from '@/i18n';
import type { Role, User } from '@/services/types';

export interface NavItem {
  to: string;
  label: TextKey;
  icon: LucideIcon;
}
const home: NavItem = { to: '/app', label: 'nav.dashboard', icon: LayoutDashboard };
const courses: NavItem = { to: '/app/courses', label: 'nav.courses', icon: BookOpen };
const messages: NavItem = { to: '/app/messages', label: 'nav.messages', icon: MessagesSquare };

const items: Record<Role, NavItem[]> = {
  STUDENT: [
    home, courses,
    { to: '/app/progress', label: 'nav.progress', icon: ChartLine },
    { to: '/app/recommendations', label: 'nav.recommendations', icon: Target },
    { to: '/app/tutor', label: 'nav.tutor', icon: MessageCircle },
    { to: '/app/reports', label: 'nav.reports', icon: FileText },
  ],
  TEACHER: [
    home, courses,
    { to: '/app/studio', label: 'nav.studio', icon: Sparkles },
    { to: '/app/reviews', label: 'nav.reviews', icon: ListChecks },
    messages,
  ],
  PARENT: [home, { to: '/app/children', label: 'nav.children', icon: Users }, messages],
  SCHOOL_ADMIN: [
    home,
    { to: '/app/users', label: 'nav.users', icon: Users },
    courses,
    { to: '/app/reports', label: 'nav.reports', icon: FileText },
    { to: '/app/subscription', label: 'nav.subscription', icon: CreditCard },
    { to: '/app/school', label: 'nav.school', icon: School },
    { to: '/app/activity', label: 'nav.activity', icon: History },
  ],
};

export const navigationFor = (user: User): NavItem[] =>
  user.schoolAdmin?.platformOperator ? [...items[user.role], { to: '/app/schools', label: 'nav.schools', icon: Building2 }] : items[user.role];
