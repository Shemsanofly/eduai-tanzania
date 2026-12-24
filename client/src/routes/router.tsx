import { lazy, type ReactElement } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation, type RouteObject } from 'react-router-dom';
import { ErrorState, Skeleton } from '@/components/ui';
import { useAuth, useUser } from '@/contexts/AuthContext';
import { AppLayout } from '@/layouts/AppLayout';
import { LoginPage, RegisterPage } from '@/pages/auth';
import LandingPage from '@/pages/LandingPage';
import { CrashPage, NotFoundPage } from '@/pages/StatusPages';
import type { Role } from '@/services/types';

/** Each area is its own download, so a student never pays for the administrator's screens. */
const page = <K extends string>(load: () => Promise<Record<K, () => ReactElement>>, name: K) => lazy(async () => ({ default: (await load())[name] }));
const student = () => import('@/pages/student');
const teacher = () => import('@/pages/teacher');
const parent = () => import('@/pages/parent');
const admin = () => import('@/pages/admin');
const account = () => import('@/pages/account');
const assignment = () => import('@/pages/AssignmentPage');

const StudentDashboard = lazy(() => import('@/dashboards/StudentDashboard'));
const TeacherDashboard = lazy(() => import('@/dashboards/TeacherDashboard'));
const ParentDashboard = lazy(() => import('@/dashboards/ParentDashboard'));
const AdminDashboard = lazy(() => import('@/dashboards/AdminDashboard'));
const CoursesPage = page(() => import('@/pages/CoursesPage'), 'CoursesPage');
const CoursePage = page(() => import('@/pages/CoursePage'), 'CoursePage');
const MaterialPage = page(() => import('@/pages/MaterialPage'), 'MaterialPage');
const AssignmentPage = page(assignment, 'AssignmentPage');
const AttemptPage = page(assignment, 'AttemptPage');
const ProgressPage = page(student, 'ProgressPage');
const PracticePage = page(student, 'PracticePage');
const RecommendationsPage = page(student, 'RecommendationsPage');
const StudentReportsPage = page(student, 'StudentReportsPage');
const TutorPage = page(() => import('@/pages/TutorPage'), 'TutorPage');
const StudioPage = page(teacher, 'StudioPage');
const ReviewsPage = page(teacher, 'ReviewsPage');
const LessonPlanPage = page(teacher, 'LessonPlanPage');
const ChildrenPage = page(parent, 'ChildrenPage');
const ChildReportPage = page(parent, 'ChildReportPage');
const StudentPage = page(parent, 'StudentPage');
const MessagesPage = page(() => import('@/pages/MessagesPage'), 'MessagesPage');
const ProfilePage = page(account, 'ProfilePage');
const NotificationsPage = page(account, 'NotificationsPage');
const UsersPage = page(admin, 'UsersPage');
const SchoolPage = page(admin, 'SchoolPage');
const ActivityPage = page(admin, 'ActivityPage');
const SchoolReportPage = page(admin, 'SchoolReportPage');
const PlatformSchoolsPage = page(admin, 'PlatformSchoolsPage');
const SubscriptionPage = page(() => import('@/pages/SubscriptionPage'), 'SubscriptionPage');

function RequireSignIn() {
  const { user, checking, problem, retry, lastUserId } = useAuth();
  const location = useLocation();
  if (checking) return <div className="p-10"><Skeleton className="h-64" /></div>;
  if (!user && problem) return <div className="mx-auto max-w-2xl p-6 sm:p-10"><ErrorState error={problem} retry={retry} /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search, by: lastUserId }} />;
  return <AppLayout key={user.id} />;
}
/** Hides pages that make no sense for a role. The API is what actually protects the data. */
function Only({ roles }: { roles: Role[] }) {
  return roles.includes(useUser().role) ? <Outlet /> : <NotFoundPage />;
}
function Dashboard() {
  const { role } = useUser();
  return role === 'STUDENT' ? <StudentDashboard /> : role === 'TEACHER' ? <TeacherDashboard /> : role === 'PARENT' ? <ParentDashboard /> : <AdminDashboard />;
}
const Reports = () => (useUser().role === 'STUDENT' ? <StudentReportsPage /> : <SchoolReportPage />);
const only = (roles: Role[], children: RouteObject[]): RouteObject => ({ element: <Only roles={roles} />, children });

export const router = createBrowserRouter([
  {
    errorElement: <CrashPage />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      {
        path: '/app', element: <RequireSignIn />,
        children: [
          { index: true, element: <Dashboard /> },
          { path: 'profile', element: <ProfilePage /> },
          { path: 'notifications', element: <NotificationsPage /> },
          only(['STUDENT', 'TEACHER', 'SCHOOL_ADMIN'], [
            { path: 'courses', element: <CoursesPage /> },
            { path: 'courses/:id', element: <CoursePage /> },
            { path: 'materials/:id', element: <MaterialPage /> },
          ]),
          only(['STUDENT', 'TEACHER'], [
            { path: 'assignments/:id', element: <AssignmentPage /> },
            { path: 'attempts/:id', element: <AttemptPage /> },
          ]),
          only(['STUDENT'], [
            { path: 'progress', element: <ProgressPage /> },
            { path: 'practice', element: <PracticePage /> },
            { path: 'recommendations', element: <RecommendationsPage /> },
            { path: 'tutor', element: <TutorPage /> },
          ]),
          only(['TEACHER'], [
            { path: 'studio', element: <StudioPage /> },
            { path: 'reviews', element: <ReviewsPage /> },
            { path: 'lesson-plans/:id', element: <LessonPlanPage /> },
          ]),
          only(['PARENT'], [
            { path: 'children', element: <ChildrenPage /> },
            { path: 'children/:studentId', element: <ChildReportPage /> },
          ]),
          only(['PARENT', 'TEACHER'], [
            { path: 'messages', element: <MessagesPage /> },
            { path: 'messages/:threadId', element: <MessagesPage /> },
          ]),
          only(['TEACHER', 'SCHOOL_ADMIN'], [{ path: 'students/:studentId', element: <StudentPage /> }]),
          only(['STUDENT', 'SCHOOL_ADMIN'], [{ path: 'reports', element: <Reports /> }]),
          only(['SCHOOL_ADMIN'], [
            { path: 'users', element: <UsersPage /> },
            { path: 'subscription', element: <SubscriptionPage /> },
            { path: 'school', element: <SchoolPage /> },
            { path: 'activity', element: <ActivityPage /> },
            { path: 'schools', element: <PlatformSchoolsPage /> },
          ]),
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
