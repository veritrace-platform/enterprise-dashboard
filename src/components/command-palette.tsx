"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Building2,
  CornerDownLeft,
  FilePlus2,
  FileSpreadsheet,
  Layers,
  LayoutDashboard,
  MapPin,
  Package,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import {
  canCreateShipment,
  canManageTenantProfile,
  canSeeNavItem,
} from "@/lib/auth/permission";
import type { SessionUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

interface CommandAction {
  id: string;
  group: string;
  label: string;
  hint: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function CommandPalette({
  open,
  onOpenChange,
  user,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: SessionUser;
}) {
  const t = useTranslations("commandPalette");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const navActions = useMemo<CommandAction[]>(() => {
    const list: CommandAction[] = [];
    if (canSeeNavItem(user, "overview")) {
      list.push({
        id: "overview",
        group: t("groups.navigate"),
        label: t("overview"),
        hint: "/",
        href: "/",
        icon: LayoutDashboard,
      });
    }
    if (canSeeNavItem(user, "shipments")) {
      list.push({
        id: "shipments",
        group: t("groups.navigate"),
        label: t("shipments"),
        hint: "/shipments",
        href: "/shipments",
        icon: FileSpreadsheet,
      });
      if (canCreateShipment(user).allowed) {
        list.push({
          id: "shipments-new",
          group: t("groups.actions"),
          label: t("createShipment"),
          hint: "/shipments/new",
          href: "/shipments/new",
          icon: FilePlus2,
        });
      }
    }
    if (canSeeNavItem(user, "lots")) {
      list.push({
        id: "lots",
        group: t("groups.navigate"),
        label: t("lots"),
        hint: "/lots",
        href: "/lots",
        icon: Layers,
      });
    }
    if (canSeeNavItem(user, "inventory")) {
      list.push({
        id: "inventory",
        group: t("groups.navigate"),
        label: t("inventory"),
        hint: "/inventory",
        href: "/inventory",
        icon: Boxes,
      });
    }
    if (canSeeNavItem(user, "alerts")) {
      list.push({
        id: "alerts",
        group: t("groups.navigate"),
        label: t("alerts"),
        hint: "/alerts",
        href: "/alerts",
        icon: AlertTriangle,
      });
    }
    if (canSeeNavItem(user, "locations")) {
      list.push({
        id: "locations",
        group: t("groups.catalog"),
        label: t("locations"),
        hint: "/catalog/locations",
        href: "/catalog/locations",
        icon: MapPin,
      });
    }
    if (canSeeNavItem(user, "products")) {
      list.push({
        id: "products",
        group: t("groups.catalog"),
        label: t("products"),
        hint: "/catalog/products",
        href: "/catalog/products",
        icon: Package,
      });
    }
    if (canSeeNavItem(user, "users")) {
      list.push({
        id: "users",
        group: t("groups.admin"),
        label: t("users"),
        hint: "/users",
        href: "/users",
        icon: Users,
      });
    }
    if (canSeeNavItem(user, "settings")) {
      list.push({
        id: "settings-profile",
        group: t("groups.admin"),
        label: t("profile"),
        hint: "/settings/profile",
        href: "/settings/profile",
        icon: Settings,
      });
      if (canManageTenantProfile(user)) {
        list.push({
          id: "settings-tenant",
          group: t("groups.admin"),
          label: t("tenant"),
          hint: "/settings/tenant",
          href: "/settings/tenant",
          icon: Building2,
        });
      }
    }
    return list;
  }, [user, t]);

  const filteredActions = useMemo<CommandAction[]>(() => {
    const trimmed = query.trim();
    const searchItems: CommandAction[] = [];

    if (trimmed.length > 0) {
      searchItems.push({
        id: "search-shipments",
        group: t("groups.lookup"),
        label: t("lookup", { trimmed }),
        hint: "Enter",
        href: `/shipments?q=${encodeURIComponent(trimmed)}`,
        icon: Search,
      });
    }

    if (!trimmed) {
      return navActions;
    }

    const lower = trimmed.toLowerCase();
    const matchedNav = navActions.filter(
      (item) =>
        item.label.toLowerCase().includes(lower) ||
        item.hint.toLowerCase().includes(lower),
    );
    return [...searchItems, ...matchedNav];
  }, [navActions, query, t]);

  function runAction(action: CommandAction | undefined) {
    if (!action) return;
    onOpenChange(false);
    router.push(action.href);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((prev) =>
                filteredActions.length === 0
                  ? 0
                  : (prev + 1) % filteredActions.length,
              );
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((prev) =>
                filteredActions.length === 0
                  ? 0
                  : (prev - 1 + filteredActions.length) %
                    filteredActions.length,
              );
            } else if (e.key === "Enter") {
              e.preventDefault();
              runAction(filteredActions[activeIndex] ?? filteredActions[0]);
            }
          }}
          className="fixed top-[14%] left-1/2 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none"
        >
          <Dialog.Title className="sr-only">{t("title")}</Dialog.Title>
          <Dialog.Description className="sr-only">
            {t("description")}
          </Dialog.Description>

          {/* Search Input Header */}
          <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
            <Search
              className="size-4.5 shrink-0 text-[#2563EB]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              placeholder={t("placeholder")}
              className="h-8 flex-1 bg-transparent text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400"
            />
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t("close")}
                className="flex size-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {/* Results List */}
          <div className="max-h-80 overflow-y-auto p-2">
            {filteredActions.length === 0 ? (
              <p className="py-8 text-center text-xs font-medium text-slate-500">
                {t("empty")}
              </p>
            ) : (
              <ul className="space-y-1">
                {filteredActions.map((item, idx) => {
                  const Icon = item.icon;
                  const isActive = idx === activeIndex;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => runAction(item)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-xs transition-colors",
                          isActive
                            ? "bg-[#0F172A] text-white"
                            : "text-slate-700 hover:bg-slate-100",
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon
                            className={cn(
                              "size-4 shrink-0",
                              isActive ? "text-blue-400" : "text-slate-400",
                            )}
                          />
                          <span className="truncate font-bold">
                            {item.label}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold",
                            isActive ? "text-slate-300" : "text-slate-400",
                          )}
                        >
                          {item.hint}
                          <ArrowRight className="size-3" aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Keyboard Hints Footer */}
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-4 py-2 text-[11px] font-medium text-slate-500">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                  ↑↓
                </kbd>
                {t("move")}
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="inline-flex items-center rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                  <CornerDownLeft className="size-2.5" aria-hidden="true" />
                </kbd>
                {t("open")}
              </span>
            </div>
            <span className="font-mono text-[10px] font-bold text-slate-400">
              {t("escToClose")}
            </span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
