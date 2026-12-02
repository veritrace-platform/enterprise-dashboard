"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bell,
  Boxes,
  Building2,
  FilePlus2,
  FileSpreadsheet,
  Globe,
  KeySquare,
  Layers,
  LayoutDashboard,
  Link2,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  Settings,
  ShieldAlert,
  ThermometerSnowflake,
  Truck,
  Users,
  X,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { CommandPalette } from "@/components/command-palette";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { apiClient } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import { queryKeys } from "@/lib/api/query-client";
import {
  canAccessDashboard,
  canCreateShipment,
  canSeeNavItem,
} from "@/lib/auth/permission";
import { refreshAccessSession } from "@/lib/auth/refresh";
import {
  type AccessSession,
  clearAccessSession,
  getAccessSession,
  type SessionUser,
  subscribeAccessSession,
} from "@/lib/auth/session";
import { formatSscc } from "@/lib/gs1/sscc";
import type {
  NotificationBreachConfirmed,
  NotificationRecall,
} from "@/lib/realtime/events";
import type { ReadingSubscriber } from "@/lib/realtime/subscriptions";
import { RealtimeClient, type RealtimeStatus } from "@/lib/realtime/websocket";
import { cn } from "@/lib/utils";

interface SessionContextValue {
  session: AccessSession | null;
  user: SessionUser | null;
  isHydrating: boolean;
  realtimeStatus: RealtimeStatus;
  subscribeTelemetry: (sscc: string, callback: ReadingSubscriber) => () => void;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used inside AppShellProvider");
  }
  return ctx;
}

const PUBLIC_PATHS = new Set(["/login", "/register"]);

function SidebarNavigation({
  user,
  openBreachCount,
  onNavigate,
}: {
  user: SessionUser;
  openBreachCount: number;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentStep = searchParams.get("step");

  const latestShipmentQuery = useQuery({
    queryKey: queryKeys.shipments.list({ limit: 1 }),
    queryFn: async () =>
      unwrap(
        await apiClient.GET("/api/v1/shipments", {
          params: { query: { limit: 1 } },
        }),
      ),
    enabled: Boolean(user && canAccessDashboard(user)),
    staleTime: 30_000,
  });

  const currentShipmentId = useMemo(() => {
    const match = pathname.match(/^\/shipments\/([^/]+)$/);
    if (match && match[1] !== "new") {
      return match[1];
    }
    return latestShipmentQuery.data?.items?.[0]?.id ?? null;
  }, [pathname, latestShipmentQuery.data?.items]);

  const isOnShipmentDetail = Boolean(
    pathname.match(/^\/shipments\/([^/]+)$/) && pathname !== "/shipments/new",
  );

  const stepHref = (step: "2" | "3" | "4") =>
    currentShipmentId
      ? `/shipments/${currentShipmentId}?step=${step}`
      : "/shipments";

  const createShipmentAllowed = canCreateShipment(user).allowed;

  return (
    <nav
      aria-label="Primary Sidebar Navigation"
      className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
    >
      {/* OPERATIONAL OVERVIEW */}
      {canSeeNavItem(user, "overview") && (
        <div className="space-y-1">
          <div className="px-2.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            OPERATIONAL OVERVIEW
          </div>
          <ul className="space-y-0.5">
            <li>
              <Link
                href="/"
                onClick={onNavigate}
                aria-current={pathname === "/" ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                  pathname === "/"
                    ? "bg-[#0F172A] font-bold text-white shadow-xs"
                    : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <LayoutDashboard
                  className="size-4 shrink-0"
                  aria-hidden="true"
                />
                <span>Control Tower</span>
              </Link>
            </li>
          </ul>
        </div>
      )}

      {/* SHIPMENTS & DISPATCH */}
      {canSeeNavItem(user, "shipments") && (
        <div className="space-y-1">
          <div className="px-2.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            SHIPMENTS &amp; DISPATCH
          </div>
          <ul className="space-y-0.5">
            <li>
              <Link
                href="/shipments"
                onClick={onNavigate}
                aria-current={pathname === "/shipments" ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                  pathname === "/shipments"
                    ? "bg-[#0F172A] font-bold text-white shadow-xs"
                    : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <FileSpreadsheet
                  className="size-4 shrink-0"
                  aria-hidden="true"
                />
                <span>Quản lý vận đơn</span>
              </Link>
            </li>
            {createShipmentAllowed && (
              <li>
                <Link
                  href="/shipments/new"
                  onClick={onNavigate}
                  aria-current={
                    pathname === "/shipments/new" ? "page" : undefined
                  }
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                    pathname === "/shipments/new"
                      ? "bg-[#0F172A] font-bold text-white shadow-xs"
                      : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                  )}
                >
                  <FilePlus2 className="size-4 shrink-0" aria-hidden="true" />
                  <span>Tạo vận đơn</span>
                </Link>
              </li>
            )}
            <li>
              <Link
                href={stepHref("2")}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                  isOnShipmentDetail && currentStep === "2"
                    ? "bg-[#0F172A] font-bold text-white shadow-xs"
                    : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <Truck className="size-4 shrink-0" aria-hidden="true" />
                <span>Điều phối &amp; Gán tài xế</span>
              </Link>
            </li>
            <li>
              <Link
                href={stepHref("3")}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                  isOnShipmentDetail && currentStep === "3"
                    ? "bg-[#0F172A] font-bold text-white shadow-xs"
                    : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <KeySquare className="size-4 shrink-0" aria-hidden="true" />
                <span>Cấp mã Pickup Dock</span>
              </Link>
            </li>
            <li>
              <Link
                href={stepHref("4")}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                  isOnShipmentDetail && (currentStep === "4" || !currentStep)
                    ? "bg-[#0F172A] font-bold text-white shadow-xs"
                    : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <Link2 className="size-4 shrink-0" aria-hidden="true" />
                <span>Hành trình &amp; Hash Chain</span>
              </Link>
            </li>
          </ul>
        </div>
      )}

      {/* WAREHOUSE & LOTS */}
      <div className="space-y-1">
        <div className="px-2.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          WAREHOUSE &amp; LOTS
        </div>
        <ul className="space-y-0.5">
          {canSeeNavItem(user, "lots") && (
            <li>
              <Link
                href="/lots"
                onClick={onNavigate}
                aria-current={pathname.startsWith("/lots") ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                  pathname.startsWith("/lots")
                    ? "bg-[#0F172A] font-bold text-white shadow-xs"
                    : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <Layers className="size-4 shrink-0" aria-hidden="true" />
                <span>Khởi tạo Lô - Commission</span>
              </Link>
            </li>
          )}
          {canSeeNavItem(user, "inventory") && (
            <li>
              <Link
                href="/inventory"
                onClick={onNavigate}
                aria-current={
                  pathname.startsWith("/inventory") ? "page" : undefined
                }
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                  pathname.startsWith("/inventory")
                    ? "bg-[#0F172A] font-bold text-white shadow-xs"
                    : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <Boxes className="size-4 shrink-0" aria-hidden="true" />
                <span>Bảng tồn kho Balances</span>
              </Link>
            </li>
          )}
          {canSeeNavItem(user, "alerts") && (
            <li>
              <Link
                href="/alerts"
                onClick={onNavigate}
                aria-current={
                  pathname.startsWith("/alerts") ? "page" : undefined
                }
                className={cn(
                  "flex items-center justify-between rounded-xl px-3 py-2 text-xs transition-colors",
                  pathname.startsWith("/alerts")
                    ? "bg-[#0F172A] font-bold text-white shadow-xs"
                    : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <span className="flex items-center gap-2.5">
                  <AlertTriangle
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Thu hồi khẩn cấp Recall</span>
                </span>
                {openBreachCount > 0 && (
                  <span className="rounded-full bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-700">
                    {openBreachCount}
                  </span>
                )}
              </Link>
            </li>
          )}
        </ul>
      </div>

      {/* MASTER DATA & CATALOG */}
      {(canSeeNavItem(user, "locations") ||
        canSeeNavItem(user, "products")) && (
        <div className="space-y-1">
          <div className="px-2.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            MASTER DATA &amp; CATALOG
          </div>
          <ul className="space-y-0.5">
            {canSeeNavItem(user, "locations") && (
              <li>
                <Link
                  href="/catalog/locations"
                  onClick={onNavigate}
                  aria-current={
                    pathname.startsWith("/catalog/locations")
                      ? "page"
                      : undefined
                  }
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                    pathname.startsWith("/catalog/locations")
                      ? "bg-[#0F172A] font-bold text-white shadow-xs"
                      : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                  )}
                >
                  <MapPin className="size-4 shrink-0" aria-hidden="true" />
                  <span>Địa điểm &amp; Geo-fence</span>
                </Link>
              </li>
            )}
            {canSeeNavItem(user, "products") && (
              <li>
                <Link
                  href="/catalog/products"
                  onClick={onNavigate}
                  aria-current={
                    pathname.startsWith("/catalog/products")
                      ? "page"
                      : undefined
                  }
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                    pathname.startsWith("/catalog/products")
                      ? "bg-[#0F172A] font-bold text-white shadow-xs"
                      : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                  )}
                >
                  <Package className="size-4 shrink-0" aria-hidden="true" />
                  <span>Sản phẩm &amp; Nhiệt độ</span>
                </Link>
              </li>
            )}
          </ul>
        </div>
      )}

      {/* PLATFORM */}
      <div className="space-y-1">
        <div className="px-2.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          PLATFORM
        </div>
        <ul className="space-y-0.5">
          {canSeeNavItem(user, "users") && (
            <li>
              <Link
                href="/users"
                onClick={onNavigate}
                aria-current={
                  pathname.startsWith("/users") ? "page" : undefined
                }
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                  pathname.startsWith("/users")
                    ? "bg-[#0F172A] font-bold text-white shadow-xs"
                    : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <Users className="size-4 shrink-0" aria-hidden="true" />
                <span>Quản lý Người dùng</span>
              </Link>
            </li>
          )}
          {canSeeNavItem(user, "settings") && (
            <li>
              <Link
                href="/settings/profile"
                onClick={onNavigate}
                aria-current={
                  pathname.startsWith("/settings") ? "page" : undefined
                }
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                  pathname.startsWith("/settings")
                    ? "bg-[#0F172A] font-bold text-white shadow-xs"
                    : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <Settings className="size-4 shrink-0" aria-hidden="true" />
                <span>System Settings</span>
              </Link>
            </li>
          )}
        </ul>
      </div>
    </nav>
  );
}

function BrandMark() {
  return (
    <span
      aria-hidden="true"
      className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] text-white shadow-xs"
    >
      <ThermometerSnowflake className="size-4.5 text-[#38BDF8]" />
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const tNav = useTranslations("nav");
  const tApp = useTranslations("app");
  const tAuth = useTranslations("auth");
  const tRole = useTranslations("role");
  const tRealtime = useTranslations("realtime");

  const session = useSyncExternalStore(
    subscribeAccessSession,
    getAccessSession,
    () => null,
  );
  const user = session?.user ?? null;

  const [isHydrating, setIsHydrating] = useState(true);
  const [realtimeStatus, setRealtimeStatus] =
    useState<RealtimeStatus>("disconnected");
  const [breachToasts, setBreachToasts] = useState<
    NotificationBreachConfirmed[]
  >([]);
  const [pendingRecalls, setPendingRecalls] = useState<NotificationRecall[]>(
    [],
  );
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const acknowledgedRecallsRef = useRef<Set<string>>(new Set());
  const realtimeRef = useRef<RealtimeClient | null>(null);

  const isPublicRoute = PUBLIC_PATHS.has(pathname);

  useEffect(() => {
    let active = true;
    async function restore() {
      if (!getAccessSession()) {
        await refreshAccessSession();
      }
      if (active) {
        setIsHydrating(false);
      }
    }
    void restore();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isHydrating) {
      return;
    }
    if (!session && !isPublicRoute) {
      router.replace("/login");
      return;
    }
    if (session && isPublicRoute && canAccessDashboard(session.user)) {
      router.replace("/");
    }
  }, [isHydrating, isPublicRoute, router, session]);

  useEffect(() => {
    if (!session || !canAccessDashboard(session.user)) {
      realtimeRef.current?.disconnect();
      realtimeRef.current = null;
      setRealtimeStatus("disconnected");
      return;
    }

    const client = new RealtimeClient(queryClient, {
      onStatusChange: setRealtimeStatus,
      onBreachConfirmed: (breach) => {
        setBreachToasts((prev) => [breach, ...prev].slice(0, 3));
      },
      onShipmentRecalled: (recall) => {
        const key = `${recall.recall_id}:${recall.shipment_id}`;
        if (acknowledgedRecallsRef.current.has(key)) {
          return;
        }
        setPendingRecalls((prev) =>
          prev.some((item) => item.shipment_id === recall.shipment_id)
            ? prev
            : [...prev, recall],
        );
      },
    });
    realtimeRef.current = client;
    client.connect();

    return () => {
      client.disconnect();
      if (realtimeRef.current === client) {
        realtimeRef.current = null;
      }
    };
  }, [queryClient, session]);

  const subscribeTelemetry = useCallback(
    (sscc: string, callback: ReadingSubscriber) => {
      if (!realtimeRef.current) {
        return () => undefined;
      }
      return realtimeRef.current.subscribeTelemetry(sscc, callback);
    },
    [],
  );

  const logout = useCallback(async () => {
    realtimeRef.current?.disconnect();
    await fetch("/bff/session/logout", {
      method: "POST",
      credentials: "same-origin",
    }).catch(() => null);
    clearAccessSession();
    queryClient.clear();
    router.replace("/login");
  }, [queryClient, router]);

  const incidentSummaryQuery = useQuery({
    queryKey: queryKeys.telemetry.incidentsSummary(),
    queryFn: async () =>
      unwrap(await apiClient.GET("/api/v1/telemetry/incidents/summary")),
    enabled: Boolean(user && canAccessDashboard(user) && !isPublicRoute),
    retry: false,
  });

  const openBreachCount = incidentSummaryQuery.data?.open_count ?? 0;

  const contextValue = useMemo<SessionContextValue>(
    () => ({
      session,
      user,
      isHydrating,
      realtimeStatus,
      subscribeTelemetry,
      logout,
    }),
    [isHydrating, logout, realtimeStatus, session, subscribeTelemetry, user],
  );

  const activeRecall = pendingRecalls[0] ?? null;

  function acknowledgeRecall(recall: NotificationRecall) {
    acknowledgedRecallsRef.current.add(
      `${recall.recall_id}:${recall.shipment_id}`,
    );
    setPendingRecalls((prev) =>
      prev.filter((item) => item.shipment_id !== recall.shipment_id),
    );
  }

  function switchLocale(nextLocale: "vi" | "en") {
    router.replace(pathname, { locale: nextLocale });
  }

  if (isPublicRoute) {
    return (
      <SessionContext.Provider value={contextValue}>
        {children}
      </SessionContext.Provider>
    );
  }

  if (isHydrating || !user) {
    return (
      <SessionContext.Provider value={contextValue}>
        <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F8FAFC] text-sm font-semibold text-slate-600">
          <div className="flex size-11 animate-pulse items-center justify-center rounded-2xl bg-[#0F172A] text-white shadow-xs">
            <ThermometerSnowflake className="size-5 text-[#38BDF8]" />
          </div>
          <span>{tAuth("sessionRestoring")}</span>
        </div>
      </SessionContext.Provider>
    );
  }

  if (!canAccessDashboard(user)) {
    return (
      <SessionContext.Provider value={contextValue}>
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F8FAFC] p-6 text-center text-slate-900">
          <div className="flex size-14 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-600">
            <ShieldAlert className="size-7" aria-hidden="true" />
          </div>
          <p className="max-w-md text-sm font-semibold text-slate-800">
            {tAuth("driverRoleBlocked")}
          </p>
          <Button variant="outline" onClick={() => void logout()}>
            <LogOut className="size-4" aria-hidden="true" />
            {tNav("logout")}
          </Button>
        </div>
      </SessionContext.Provider>
    );
  }

  return (
    <SessionContext.Provider value={contextValue}>
      <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900">
        {/* Left GS1 Control Tower Sidebar (Desktop) */}
        <aside
          aria-label="GS1 Control Tower Sidebar"
          className="sticky top-0 hidden h-screen w-62 shrink-0 flex-col border-r border-slate-200/90 bg-white lg:flex"
        >
          <div className="flex h-14 items-center gap-2.5 border-b border-slate-200/80 px-4">
            <Link href="/" className="flex items-center gap-2.5">
              <BrandMark />
              <div className="leading-tight">
                <div className="text-xs font-extrabold tracking-tight text-slate-900">
                  VeriTrace Tower
                </div>
                <div className="font-mono text-[9px] font-bold tracking-wider text-slate-400 uppercase">
                  GS1 COLD-CHAIN ENGINE
                </div>
              </div>
            </Link>
          </div>

          <Suspense fallback={<div className="flex-1 px-3 py-4" />}>
            <SidebarNavigation user={user} openBreachCount={openBreachCount} />
          </Suspense>

          <div className="border-t border-slate-200/80 p-3.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono font-bold text-slate-700">
                GCP {user.tenant.gs1_company_prefix}
              </span>
              <span className="rounded-md bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#2563EB]">
                EPCIS 2.0
              </span>
            </div>
            <div className="mt-0.5 truncate text-[10px] font-medium text-slate-400">
              {user.tenant.code} · {user.tenant.legal_name}
            </div>
          </div>
        </aside>

        {/* Mobile / Tablet Navigation Sheet */}
        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent
            side="left"
            className="flex w-72 flex-col gap-0 border-r border-slate-200 bg-white p-0"
          >
            <SheetTitle className="sr-only">VeriTrace Navigation</SheetTitle>
            <SheetDescription className="sr-only">
              Điều hướng các phân hệ GS1 Control Tower
            </SheetDescription>
            <div className="flex h-14 items-center gap-2.5 border-b border-slate-200/80 px-4">
              <BrandMark />
              <div className="leading-tight">
                <div className="text-xs font-extrabold tracking-tight text-slate-900">
                  VeriTrace Tower
                </div>
                <div className="font-mono text-[9px] font-bold tracking-wider text-slate-400 uppercase">
                  GS1 COLD-CHAIN ENGINE
                </div>
              </div>
            </div>
            <Suspense fallback={<div className="flex-1 px-3 py-4" />}>
              <SidebarNavigation
                user={user}
                openBreachCount={openBreachCount}
                onNavigate={() => setMobileNavOpen(false)}
              />
            </Suspense>
          </SheetContent>
        </Sheet>

        {/* Right Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Control Tower Header Bar */}
          <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
            <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
              {/* Left Mobile Drawer Trigger + Tenant Badge + Command Palette Search */}
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Mở menu điều hướng"
                  className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
                >
                  <Menu className="size-4.5" aria-hidden="true" />
                </button>

                <div className="hidden items-center gap-2 rounded-xl border border-blue-200/80 bg-blue-50/60 px-3 py-1.5 text-xs font-bold text-slate-900 md:flex">
                  <Building2
                    className="size-3.5 shrink-0 text-[#2563EB]"
                    aria-hidden="true"
                  />
                  <span className="max-w-64 truncate">
                    {user.tenant.code} · {user.tenant.legal_name}
                  </span>
                  <span className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#2563EB]">
                    GCP {user.tenant.gs1_company_prefix}
                  </span>
                </div>

                {/* Command Palette Trigger */}
                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  className="flex h-9 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 text-xs font-medium text-slate-500 transition hover:border-slate-300 hover:bg-white sm:w-72"
                >
                  <Search
                    className="size-3.5 shrink-0 text-slate-400"
                    aria-hidden="true"
                  />
                  <span className="flex-1 truncate text-left">
                    Tìm SSCC, GTIN, Lô hàng...
                  </span>
                  <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-500 sm:inline-block">
                    Ctrl K
                  </kbd>
                </button>
              </div>

              {/* Right Live Telemetry Status, Alerts, Language & User Menu */}
              <div className="flex items-center gap-2">
                <output
                  aria-live="polite"
                  className={cn(
                    "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-bold sm:inline-flex",
                    realtimeStatus === "connected"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-slate-100 text-slate-600",
                  )}
                  title={tRealtime(realtimeStatus)}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-2 rounded-full",
                      realtimeStatus === "connected"
                        ? "bg-emerald-500"
                        : "bg-slate-400",
                    )}
                  />
                  <span>
                    {realtimeStatus === "connected" ? "EPCIS Live" : "Offline"}
                  </span>
                </output>

                <Link
                  href="/alerts"
                  className="relative inline-flex size-9 items-center justify-center rounded-xl border border-transparent text-slate-600 transition-colors hover:border-slate-200 hover:bg-slate-50"
                  aria-label={tRealtime("openBreaches", {
                    count: openBreachCount,
                  })}
                  title={tRealtime("openBreaches", { count: openBreachCount })}
                >
                  <Bell className="size-4" aria-hidden="true" />
                  {openBreachCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-extrabold text-white">
                      {openBreachCount}
                    </span>
                  )}
                </Link>

                <button
                  type="button"
                  onClick={() => switchLocale(locale === "vi" ? "en" : "vi")}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-2.5 font-mono text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
                  aria-label={`${tNav("language")}: ${locale === "vi" ? "English" : "Tiếng Việt"}`}
                  title={`${tNav("language")}: ${locale === "vi" ? "English" : "Tiếng Việt"}`}
                >
                  <Globe
                    className="size-3.5 text-[#2563EB]"
                    aria-hidden="true"
                  />
                  <span>{locale.toUpperCase()}</span>
                </button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1 text-right transition hover:bg-slate-100"
                    >
                      <div className="hidden leading-tight sm:block">
                        <div className="max-w-40 truncate text-xs font-bold text-slate-900">
                          {user.full_name}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500">
                          {tRole(user.role)}
                        </div>
                      </div>
                      <span className="flex size-8 items-center justify-center rounded-xl bg-[#0F172A] font-mono text-xs font-extrabold text-white">
                        {user.full_name.charAt(0).toUpperCase()}
                      </span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="space-y-0.5">
                      <div className="truncate text-sm font-bold">
                        {user.full_name}
                      </div>
                      <div className="truncate font-mono text-xs font-normal text-muted-foreground">
                        {user.email}
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/settings/profile">{tNav("profile")}</Link>
                    </DropdownMenuItem>
                    {user.role === "ADMIN" && (
                      <DropdownMenuItem asChild>
                        <Link href="/settings/tenant">{tNav("tenant")}</Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() =>
                        switchLocale(locale === "vi" ? "en" : "vi")
                      }
                    >
                      <Globe className="size-4" aria-hidden="true" />
                      {tNav("language")}:{" "}
                      {locale === "vi" ? "English" : "Tiếng Việt"}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => void logout()}
                    >
                      <LogOut className="size-4" aria-hidden="true" />
                      {tNav("logout")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </header>

          {/* Main Workspace Container */}
          <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6">
            {children}
          </main>
        </div>

        <CommandPalette
          open={commandOpen}
          onOpenChange={setCommandOpen}
          user={user}
        />

        {/* Floating Realtime Breach Toasts */}
        {breachToasts.length > 0 && (
          <div className="fixed right-4 bottom-4 z-40 flex w-full max-w-sm flex-col gap-2.5">
            {breachToasts.map((toast) => (
              <output
                key={toast.incident_id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-white p-4 text-xs text-slate-900 shadow-xl ring-1 ring-rose-500/10"
              >
                <Link
                  href={`/shipments/${toast.shipment_id}`}
                  className="flex min-w-0 flex-1 items-start gap-3"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                    <AlertTriangle className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <p className="font-extrabold text-rose-800">
                      {tRealtime("breachToastTitle")}
                    </p>
                    <p className="leading-relaxed font-medium text-slate-600">
                      {tRealtime("breachToastBody", {
                        product: toast.product_name,
                        sscc: formatSscc(toast.sscc),
                        temp: toast.temperature_celsius.toFixed(1),
                      })}
                    </p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    setBreachToasts((prev) =>
                      prev.filter(
                        (item) => item.incident_id !== toast.incident_id,
                      ),
                    )
                  }
                  className="flex size-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label={tApp("close")}
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </output>
            ))}
          </div>
        )}

        {/* Emergency Recall AlertDialog */}
        {activeRecall && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="recall-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-lg rounded-2xl border-2 border-rose-600 bg-[#0F172A] p-6 text-white shadow-2xl">
              <div className="flex items-start gap-3.5">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
                  <ShieldAlert className="size-6" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1 space-y-3.5">
                  <div>
                    <span className="font-mono text-[10px] font-bold tracking-widest text-rose-400 uppercase">
                      CRITICAL CUSTODY LOCK
                    </span>
                    <h2
                      id="recall-modal-title"
                      className="mt-0.5 text-lg font-extrabold tracking-tight text-white"
                    >
                      {tRealtime("recallModalTitle")}
                    </h2>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-300">
                    {tRealtime("recallModalDescription")}
                  </p>
                  <dl className="grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs">
                    <div>
                      <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        SSCC-18
                      </dt>
                      <dd className="mt-0.5 font-mono font-bold text-white">
                        {formatSscc(activeRecall.sscc)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Lot
                      </dt>
                      <dd className="mt-0.5 font-mono font-bold text-rose-300">
                        {activeRecall.lot_number}
                      </dd>
                    </div>
                    <div className="col-span-2 border-t border-white/10 pt-2.5">
                      <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        {tRealtime("recallReason")}
                      </dt>
                      <dd className="mt-0.5 font-semibold text-white">
                        {activeRecall.reason}
                      </dd>
                    </div>
                  </dl>
                  <div className="flex flex-wrap justify-end gap-2.5 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 rounded-xl border-white/20 bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20 hover:text-white"
                      onClick={() => {
                        const shipmentId = activeRecall.shipment_id;
                        acknowledgeRecall(activeRecall);
                        router.push(`/shipments/${shipmentId}`);
                      }}
                    >
                      {tRealtime("viewShipment")}
                    </Button>
                    <Button
                      size="sm"
                      className="h-9 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700"
                      onClick={() => acknowledgeRecall(activeRecall)}
                    >
                      {tRealtime("acknowledgeRecall")}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </SessionContext.Provider>
  );
}
