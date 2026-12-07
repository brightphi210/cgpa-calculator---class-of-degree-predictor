import {
  BookOpen,
  FileText,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Sliders,
  Sun,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardView } from './components/DashboardView';
import { DisclaimerBanner } from './components/DisclaimerBanner';
import { HelpView } from './components/HelpView';
import { PredictorView } from './components/PredictorView';
import { ReportsView } from './components/ReportsView';
import { ResetPasswordScreen } from './components/ResetPasswordScreen';
import { SemestersView } from './components/SemestersView';
import { TargetSolverView } from './components/TargetSolverView';
import { ToastProvider, useToast } from './components/Toast';
import {
  ApiError,
  deleteUserAccount,
  getCurrentUser,
  getScenarios,
  getSemesters,
  getTargets,
  getThemePreference,
  isRecoveryLink,
  logoutUser,
  onPasswordRecovery,
  onSignedOut,
  setThemePreference,
} from './lib/api';
import { btnPrimary, btnSecondary, errorBox } from './lib/UI';
import type {
  AppRoute,
  DegreeTarget,
  PredictionScenario,
  PublicUser,
  SemesterWithCourses,
  ThemeMode,
} from './types/academic';

const NAV_ITEMS: Array<{ id: AppRoute; label: string; Icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'semesters', label: 'Semesters & Courses', Icon: BookOpen },
  { id: 'predictor', label: 'What-If Predictor', Icon: Sliders },
  { id: 'solver', label: 'Target Solver', Icon: Target },
  { id: 'reports', label: 'Reports', Icon: FileText },
  { id: 'help', label: 'Help', Icon: HelpCircle },
];

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'S'
  );
}

function WorkspaceApp() {
  const { showToast } = useToast();

  const [theme, setTheme] = useState<ThemeMode>(() => getThemePreference());
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [recovering, setRecovering] = useState(() => isRecoveryLink());

  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [semesters, setSemesters] = useState<SemesterWithCourses[]>([]);
  const [scenarios, setScenarios] = useState<PredictionScenario[]>([]);
  const [targets, setTargets] = useState<DegreeTarget[]>([]);
  const [selectedSemesterId, setSelectedSemesterId] = useState<string | null>(null);

  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [accountDeleting, setAccountDeleting] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    setThemePreference(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const resetWorkspace = useCallback(() => {
    setUser(null);
    setSemesters([]);
    setScenarios([]);
    setTargets([]);
    setSelectedSemesterId(null);
    setMobileMenuOpen(false);
  }, []);

  const loadUserWorkspace = useCallback(async (userId: string) => {
    setDataLoading(true);
    setDataError(null);
    try {
      const [sems, scns, tgts] = await Promise.all([
        getSemesters(userId),
        getScenarios(userId),
        getTargets(userId),
      ]);
      setSemesters(sems);
      setScenarios(scns);
      setTargets(tgts);
    } catch (err) {
      setDataError(
        err instanceof ApiError ? err.message : 'Failed to load your saved academic records.',
      );
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((current) => {
        if (!active) return;
        setUser(current);
        if (current) void loadUserWorkspace(current.id);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadUserWorkspace]);

  // Session ended elsewhere (expired token, other tab, account removed)
  useEffect(() => onSignedOut(resetWorkspace), [resetWorkspace]);

  // Opened from a password-reset email
  useEffect(() => onPasswordRecovery(() => setRecovering(true)), []);

  const handleAuthenticated = async (authedUser: PublicUser) => {
    setUser(authedUser);
    setActiveRoute('dashboard');
    await loadUserWorkspace(authedUser.id);
    showToast(`Signed in as ${authedUser.fullName}.`);
  };

  const handleLogout = async () => {
    await logoutUser();
    resetWorkspace();
    showToast('Signed out.', 'info');
  };

  const handleRefreshSemesters = useCallback(async () => {
    if (!user) return;
    setSemesters(await getSemesters(user.id));
  }, [user]);

  const handleRefreshScenarios = useCallback(async () => {
    if (!user) return;
    setScenarios(await getScenarios(user.id));
  }, [user]);

  const handleRefreshTargets = useCallback(async () => {
    if (!user) return;
    setTargets(await getTargets(user.id));
  }, [user]);

  const handleConfirmDeleteAccount = async () => {
    if (!user) return;
    setAccountDeleting(true);
    try {
      await deleteUserAccount(user.id);
      resetWorkspace();
      setConfirmDeleteAccount(false);
      showToast('Account and all associated records deleted.', 'info');
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to delete account. Please try again.',
        'error',
      );
    } finally {
      setAccountDeleting(false);
    }
  };

  const navigateTo = (route: AppRoute) => {
    setActiveRoute(route);
    setMobileMenuOpen(false);
  };

  const navigateToSemesters = (semesterId?: string) => {
    if (semesterId) setSelectedSemesterId(semesterId);
    navigateTo('semesters');
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-50 text-neutral-500 dark:bg-neutral-950 dark:text-neutral-400">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Loading workspace...</span>
        </div>
      </div>
    );
  }

  if (recovering && user) {
    return (
      <ResetPasswordScreen
        onDone={() => {
          setRecovering(false);
          showToast('Password updated.');
        }}
      />
    );
  }

  if (!user) {
    return (
      <AuthScreen theme={theme} onToggleTheme={toggleTheme} onAuthenticated={handleAuthenticated} />
    );
  }

  const currentNavItem = NAV_ITEMS.find((n) => n.id === activeRoute) ?? NAV_ITEMS[0];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex h-16 items-center gap-3 px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-emerald-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-emerald-400">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="font-display whitespace-nowrap text-sm font-semibold tracking-tight text-neutral-900 dark:text-white">
            NUC CGPA Planner
          </span>
        </div>

        <nav aria-label="Primary navigation" className="space-y-0.5 px-3 pt-2">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeRoute === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[44px] w-full items-center gap-3 whitespace-nowrap rounded-xl px-3.5 text-left text-sm font-medium transition-colors ${active
                  ? 'bg-neutral-100 text-neutral-900 dark:bg-neutral-800/80 dark:text-white'
                  : 'text-neutral-500 hover:bg-neutral-100/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800/50 dark:hover:text-neutral-100'
                  }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-emerald-500"
                  />
                )}
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? 'text-emerald-600 dark:text-emerald-400' : ''}`}
                  aria-hidden="true"
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-neutral-200 p-4 dark:border-neutral-800">
        <div className="mb-3 flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs font-semibold text-white dark:bg-white dark:text-neutral-950">
            {initials(user.fullName)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {user.fullName}
            </p>
            <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">{user.email}</p>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <button type="button" onClick={handleLogout} className={`${btnSecondary} justify-start text-xs`}>
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sign out</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteAccount(true)}
            className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-4 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Delete account</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <aside className="no-print hidden w-64 shrink-0 border-r border-neutral-200 bg-white lg:block dark:border-neutral-800 dark:bg-neutral-950">
        <div className="sticky top-0 h-screen overflow-y-auto">{renderSidebarContent()}</div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl dark:bg-neutral-950">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-neutral-200 bg-white/80 px-4 backdrop-blur-xl sm:h-16 sm:px-6 dark:border-neutral-800 dark:bg-neutral-950/80">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-neutral-700 hover:bg-neutral-100 lg:hidden dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="font-display truncate text-sm font-medium text-neutral-500 dark:text-neutral-400">
              {currentNavItem.label}
            </h1>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 transition-colors hover:bg-neutral-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {dataLoading ? (
            <div className="space-y-4" aria-label="Loading academic records">
              <div className="h-40 animate-pulse rounded-2xl bg-neutral-200/70 dark:bg-neutral-900" />
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 animate-pulse rounded-2xl bg-neutral-200/70 dark:bg-neutral-900" />
                ))}
              </div>
              <div className="h-80 animate-pulse rounded-2xl bg-neutral-200/70 dark:bg-neutral-900" />
            </div>
          ) : dataError ? (
            <div role="alert" className={errorBox}>
              <p className="font-semibold">{dataError}</p>
              <button
                type="button"
                onClick={() => void loadUserWorkspace(user.id)}
                className={`${btnPrimary} mt-3`}
              >
                Retry loading
              </button>
            </div>
          ) : (
            <>
              {activeRoute === 'dashboard' && (
                <DashboardView
                  semesters={semesters}
                  theme={theme}
                  onNavigateToSemesters={navigateToSemesters}
                  onNavigateToSolver={() => navigateTo('solver')}
                />
              )}
              {activeRoute === 'semesters' && (
                <SemestersView
                  userId={user.id}
                  semesters={semesters}
                  selectedSemesterId={selectedSemesterId}
                  onSelectSemester={setSelectedSemesterId}
                  onRefresh={handleRefreshSemesters}
                />
              )}
              {activeRoute === 'predictor' && (
                <PredictorView
                  userId={user.id}
                  semesters={semesters}
                  scenarios={scenarios}
                  theme={theme}
                  onRefreshScenarios={handleRefreshScenarios}
                />
              )}
              {activeRoute === 'solver' && (
                <TargetSolverView
                  userId={user.id}
                  semesters={semesters}
                  targets={targets}
                  onRefreshTargets={handleRefreshTargets}
                />
              )}
              {activeRoute === 'reports' && <ReportsView user={user} semesters={semesters} />}
              {activeRoute === 'help' && <HelpView />}
            </>
          )}
        </main>

        <footer className="no-print mx-auto w-full max-w-6xl px-4 pb-8 pt-2 sm:px-6">
          <DisclaimerBanner compact />
        </footer>
      </div>

      <ConfirmDialog
        open={confirmDeleteAccount}
        title="Delete your account?"
        description={`Permanently delete ${user.fullName}'s account along with all semesters, courses, saved scenarios and targets? This cannot be undone.`}
        confirmLabel="Delete everything"
        destructive
        loading={accountDeleting}
        onConfirm={handleConfirmDeleteAccount}
        onCancel={() => setConfirmDeleteAccount(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <WorkspaceApp />
    </ToastProvider>
  );
}