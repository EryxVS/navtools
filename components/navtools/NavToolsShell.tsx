"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pin, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Header } from "./Header";
import { CATEGORY_STYLES, ToolIcon } from "./ToolIcon";
import { AppViewer } from "./AppViewer";
import {
  BackupModal,
  TimeZoneModal,
  VesselProfileModal,
} from "./Modals";
import { PwaRegister } from "./PwaRegister";
import {
  TOOLS_REGISTRY,
  type NavToolDef,
  type ToolCategory,
} from "@/lib/navtools/registry";
import {
  applyWatchMode,
  getWatchMode,
  loadPrefs,
  loadTzOffset,
  loadVesselProfile,
  savePrefs,
  saveTzOffset,
  saveVesselProfile,
  type DashboardPrefs,
  type VesselProfile,
  type WatchMode,
} from "@/lib/navtools/storage";
import { formatByteSize, isExcludedFromBackup } from "@/lib/navtools/backup";
import { cn } from "cn";

type FilterCategory = "all" | "fav" | "recent" | ToolCategory;

const CATEGORY_ORDER: FilterCategory[] = [
  "all",
  "fav",
  "recent",
  "nav",
  "cargo",
  "admin",
];

function triggerHaptic(ms = 8) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {}
  }
}

export function NavToolsShell() {
  const [prefs, setPrefs] = useState<DashboardPrefs>({
    pinnedIds: ["job_planner", "tz_planner", "eta_calc"],
    recentIds: [],
    compactGrid: false,
    last_updated: 0,
  });
  const [vessel, setVessel] = useState<VesselProfile>({
    vesselName: "",
    voyageNo: "",
    imo: "",
  });
  const [tzOffset, setTzOffset] = useState(0);
  const [watchMode, setWatchMode] = useState<WatchMode>("day");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [category, setCategory] = useState<FilterCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [storageBadge, setStorageBadge] = useState("0.0 KB local");

  const [runningIds, setRunningIds] = useState<string[]>([]);
  const [activePrimaryId, setActivePrimaryId] = useState<string | null>(null);
  const [activeSplitId, setActiveSplitId] = useState<string | null>(null);
  const [isInAppView, setIsInAppView] = useState(false);

  const [vesselModalOpen, setVesselModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [tzModalOpen, setTzModalOpen] = useState(false);

  const [toast, setToast] = useState<{
    msg: string;
    type: "success" | "error";
  } | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (msg: string, type: "success" | "error" = "success") => {
      setToast({ msg, type });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToast(null), 3000);
    },
    []
  );

  const refreshStorageStats = useCallback(() => {
    if (typeof window === "undefined") return;
    let totalBytes = 0;
    let count = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || isExcludedFromBackup(k)) continue;
      count++;
      totalBytes += (k.length + (localStorage.getItem(k) || "").length) * 2;
    }
    setStorageBadge(`${formatByteSize(totalBytes)} · ${count} keys`);
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setPrefs(loadPrefs());
      setVessel(loadVesselProfile());
      setTzOffset(loadTzOffset());
      setWatchMode(getWatchMode());
      refreshStorageStats();
    });

    const onFsChange = () =>
      setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("fullscreenchange", onFsChange);
    };
  }, [refreshStorageStats]);

  useEffect(() => {
    if (isInAppView && activePrimaryId) {
      const tool = TOOLS_REGISTRY.find((t) => t.id === activePrimaryId);
      const vsl = vessel.vesselName || "VESSEL";
      const voy = vessel.voyageNo ? ` - VOY ${vessel.voyageNo}` : "";
      const prefix = tool ? tool.title.toUpperCase() : "NAVTOOLS";
      document.title = `${prefix} - ${vsl}${voy}`;
    } else {
      document.title = "NavTools";
    }
  }, [isInAppView, activePrimaryId, vessel]);

  const openAppById = useCallback(
    (toolId: string) => {
      const tool = TOOLS_REGISTRY.find((t) => t.id === toolId);
      if (!tool) return;

      triggerHaptic(10);

      setPrefs((prev) => {
        const next: DashboardPrefs = {
          ...prev,
          recentIds: [
            toolId,
            ...prev.recentIds.filter((id) => id !== toolId),
          ].slice(0, 8),
        };
        return savePrefs(next);
      });

      setRunningIds((prev) => {
        if (prev.includes(toolId)) return prev;
        const next = [...prev];
        if (next.length >= 5) {
          const evictIdx = next.findIndex(
            (id) => id !== activePrimaryId && id !== activeSplitId
          );
          if (evictIdx !== -1) next.splice(evictIdx, 1);
          else next.shift();
        }
        next.push(toolId);
        return next;
      });

      setActivePrimaryId(toolId);
      if (activeSplitId === toolId) setActiveSplitId(null);
      setIsInAppView(true);

      if (typeof window !== "undefined") {
        window.history.pushState(
          { navtoolsView: "tool", toolId },
          "",
          `#${toolId}`
        );
      }
    },
    [activePrimaryId, activeSplitId]
  );

  const minimizeToDashboard = useCallback(() => {
    triggerHaptic(8);
    setIsInAppView(false);
    refreshStorageStats();
    if (typeof window !== "undefined" && window.location.hash) {
      window.history.replaceState(
        { navtoolsView: "dashboard" },
        "",
        window.location.pathname
      );
    }
  }, [refreshStorageStats]);

  const closeSession = useCallback(
    (toolId: string, switchIfActive = true) => {
      triggerHaptic(6);
      setRunningIds((prev) => {
        const next = prev.filter((id) => id !== toolId);
        if (switchIfActive && activePrimaryId === toolId) {
          if (
            next.length > 0 &&
            typeof window !== "undefined" &&
            window.innerWidth > 768
          ) {
            setActivePrimaryId(next[next.length - 1]);
          } else {
            setActivePrimaryId(null);
            setIsInAppView(false);
          }
        }
        return next;
      });
      if (activeSplitId === toolId) setActiveSplitId(null);
    },
    [activePrimaryId, activeSplitId]
  );

  const closeAllSessions = useCallback(() => {
    triggerHaptic(10);
    setRunningIds([]);
    setActivePrimaryId(null);
    setActiveSplitId(null);
    setIsInAppView(false);
  }, []);

  const togglePin = useCallback((toolId: string) => {
    triggerHaptic(8);
    setPrefs((prev) => {
      const exists = prev.pinnedIds.includes(toolId);
      const pinnedIds = exists
        ? prev.pinnedIds.filter((id) => id !== toolId)
        : [...prev.pinnedIds, toolId];
      return savePrefs({ ...prev, pinnedIds });
    });
  }, []);

  const filteredTools = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = TOOLS_REGISTRY.filter((t) => {
      if (category === "fav" && !prefs.pinnedIds.includes(t.id)) return false;
      if (category === "recent" && !prefs.recentIds.includes(t.id)) return false;
      if (
        category !== "all" &&
        category !== "fav" &&
        category !== "recent" &&
        t.cat !== category
      ) {
        return false;
      }
      if (q) {
        const hay = `${t.title} ${t.desc} ${t.keywords} ${t.cat}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    if (category === "recent") {
      return [...list].sort(
        (a, b) =>
          prefs.recentIds.indexOf(a.id) - prefs.recentIds.indexOf(b.id)
      );
    }

    return [...list].sort((a, b) => {
      const aPin = prefs.pinnedIds.includes(a.id) ? 1 : 0;
      const bPin = prefs.pinnedIds.includes(b.id) ? 1 : 0;
      return bPin - aPin;
    });
  }, [category, searchQuery, prefs.pinnedIds, prefs.recentIds]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (
        (e.ctrlKey && e.key.toLowerCase() === "k") ||
        (e.key === "/" && activeTag !== "INPUT" && activeTag !== "TEXTAREA")
      ) {
        e.preventDefault();
        if (isInAppView) minimizeToDashboard();
        setTimeout(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }, 40);
      } else if (
        e.key === "Enter" &&
        document.activeElement === searchInputRef.current
      ) {
        if (filteredTools.length > 0) {
          e.preventDefault();
          openAppById(filteredTools[0].id);
        }
      } else if (e.altKey && ["1", "2", "3", "4", "5"].includes(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (runningIds[idx]) {
          e.preventDefault();
          openAppById(runningIds[idx]);
        }
      } else if (e.key === "Escape") {
        if (
          document.activeElement === searchInputRef.current &&
          searchQuery !== ""
        ) {
          setSearchQuery("");
        } else {
          setVesselModalOpen(false);
          setBackupModalOpen(false);
          setTzModalOpen(false);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isInAppView,
    minimizeToDashboard,
    filteredTools,
    openAppById,
    runningIds,
    searchQuery,
  ]);

  // Browser back & horizontal category swipe on mobile dashboard
  useEffect(() => {
    const onPopState = () => {
      if (vesselModalOpen || backupModalOpen || tzModalOpen) {
        setVesselModalOpen(false);
        setBackupModalOpen(false);
        setTzModalOpen(false);
        return;
      }
      if (isInAppView) {
        setIsInAppView(false);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [isInAppView, vesselModalOpen, backupModalOpen, tzModalOpen]);

  // Dashboard horizontal swipe between categories on mobile
  const swipeTouchRef = useRef<{ x: number; y: number; t: number } | null>(
    null
  );

  const handleMainTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) {
      swipeTouchRef.current = null;
      return;
    }
    const target = e.target as HTMLElement;
    if (target.closest("[data-no-swipe]")) {
      swipeTouchRef.current = null;
      return;
    }
    swipeTouchRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      t: Date.now(),
    };
  };

  const handleMainTouchEnd = (e: React.TouchEvent) => {
    const start = swipeTouchRef.current;
    swipeTouchRef.current = null;
    if (!start || !e.changedTouches.length) return;

    const dx = e.changedTouches[0].clientX - start.x;
    const dy = Math.abs(e.changedTouches[0].clientY - start.y);
    const dt = Date.now() - start.t;

    if (dt < 450 && Math.abs(dx) > 75 && Math.abs(dx) > dy * 2.2) {
      const curIdx = CATEGORY_ORDER.indexOf(category);
      if (dx < 0 && curIdx < CATEGORY_ORDER.length - 1) {
        triggerHaptic(6);
        setCategory(CATEGORY_ORDER[curIdx + 1]);
      } else if (dx > 0 && curIdx > 0) {
        triggerHaptic(6);
        setCategory(CATEGORY_ORDER[curIdx - 1]);
      }
    }
  };

  const toggleWatchMode = () => {
    triggerHaptic(8);
    const next = applyWatchMode(watchMode === "night" ? "day" : "night");
    setWatchMode(next);
  };

  const toggleCompactGrid = () => {
    triggerHaptic(6);
    setPrefs((prev) => savePrefs({ ...prev, compactGrid: !prev.compactGrid }));
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleStepTz = (delta: number) => {
    triggerHaptic(6);
    setTzOffset((prev) => saveTzOffset(prev + delta));
  };

  const handleChangeTz = (val: number) => {
    setTzOffset(saveTzOffset(val));
  };

  const counts = useMemo(
    () => ({
      all: TOOLS_REGISTRY.length,
      fav: prefs.pinnedIds.length,
      recent: prefs.recentIds.length,
      nav: TOOLS_REGISTRY.filter((t) => t.cat === "nav").length,
      cargo: TOOLS_REGISTRY.filter((t) => t.cat === "cargo").length,
      admin: TOOLS_REGISTRY.filter((t) => t.cat === "admin").length,
    }),
    [prefs.pinnedIds.length, prefs.recentIds.length]
  );

  const categoryTabs: {
    id: FilterCategory;
    label: string;
    count: number;
    dotClass?: string;
  }[] = [
    { id: "all", label: "All", count: counts.all },
    { id: "fav", label: "Pinned", count: counts.fav },
    { id: "recent", label: "Recent", count: counts.recent },
    {
      id: "nav",
      label: "Navigation",
      count: counts.nav,
      dotClass: CATEGORY_STYLES.nav.dot,
    },
    {
      id: "cargo",
      label: "Cargo & Deck",
      count: counts.cargo,
      dotClass: CATEGORY_STYLES.cargo.dot,
    },
    {
      id: "admin",
      label: "Admin",
      count: counts.admin,
      dotClass: CATEGORY_STYLES.admin.dot,
    },
  ];

  return (
    <>
      <PwaRegister />

      {isInAppView ? (
        <AppViewer
          runningIds={runningIds}
          activePrimaryId={activePrimaryId}
          activeSplitId={activeSplitId}
          vessel={vessel}
          tzOffset={tzOffset}
          watchMode={watchMode}
          isFullscreen={isFullscreen}
          onMinimizeToDashboard={minimizeToDashboard}
          onSelectPrimary={(id) => {
            triggerHaptic(6);
            setActivePrimaryId(id);
          }}
          onCloseSession={(id) => closeSession(id, true)}
          onToggleSplit={(id) => {
            if (id && !runningIds.includes(id)) {
              setRunningIds((prev) => [...prev.slice(-4), id]);
            }
            setActiveSplitId(id);
          }}
          onToggleWatchMode={toggleWatchMode}
          onOpenVesselModal={() => setVesselModalOpen(true)}
          onToggleFullscreen={toggleFullscreen}
        />
      ) : (
        <div className="flex min-h-dvh flex-col bg-background">
          <Header
            vessel={vessel}
            tzOffset={tzOffset}
            watchMode={watchMode}
            compactGrid={prefs.compactGrid}
            isFullscreen={isFullscreen}
            onOpenVesselModal={() => setVesselModalOpen(true)}
            onOpenBackupModal={() => setBackupModalOpen(true)}
            onOpenTzModal={() => setTzModalOpen(true)}
            onToggleWatchMode={toggleWatchMode}
            onToggleCompactGrid={toggleCompactGrid}
            onToggleFullscreen={toggleFullscreen}
          />

          <main
            onTouchStart={handleMainTouchStart}
            onTouchEnd={handleMainTouchEnd}
            className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-5 sm:gap-6 sm:px-6 sm:py-8"
          >
            {/* Active Sessions Strip (Horizontal momentum scroll on mobile too) */}
            {runningIds.length > 0 && (
              <div
                data-no-swipe
                className="no-scrollbar flex items-center justify-between gap-2 overflow-x-auto"
              >
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="mr-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="size-1.5 rounded-full bg-emerald-400" />
                    <span className="hidden sm:inline">Running</span>
                  </span>
                  {runningIds.map((id) => {
                    const tool = TOOLS_REGISTRY.find((t) => t.id === id);
                    if (!tool) return null;
                    return (
                      <div
                        key={id}
                        role="button"
                        tabIndex={0}
                        onClick={() => openAppById(id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openAppById(id);
                          }
                        }}
                        className="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-muted/70 px-2.5 py-1 text-xs font-medium text-foreground transition-all active:scale-95 hover:bg-accent"
                      >
                        <ToolIcon
                          iconKey={tool.iconKey}
                          cat={tool.cat}
                          className="size-3.5"
                        />
                        <span>{tool.title}</span>
                        <button
                          type="button"
                          aria-label={`Close ${tool.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            closeSession(id, false);
                          }}
                          className="-mr-1 ml-0.5 flex size-6 items-center justify-center rounded-md text-muted-foreground active:bg-muted hover:text-foreground"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={closeAllSessions}
                  className="shrink-0 text-muted-foreground active:scale-95"
                >
                  Close all
                </Button>
              </div>
            )}

            {/* Category Filter Tabs (Native single-row momentum scroll on mobile) & Search */}
            <div className="flex flex-col-reverse justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
              <div
                data-no-swipe
                className="no-scrollbar -mx-4 flex items-center overflow-x-auto px-4 sm:mx-0 sm:px-0"
              >
                <div className="inline-flex shrink-0 items-center gap-0.5 rounded-xl bg-muted/60 p-1">
                  {categoryTabs.map((tab) => {
                    const active = category === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={(e) => {
                          triggerHaptic(6);
                          setCategory(tab.id);
                          e.currentTarget.scrollIntoView({
                            behavior: "smooth",
                            inline: "center",
                            block: "nearest",
                          });
                        }}
                        className={cn(
                          "inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all active:scale-95",
                          active
                            ? "bg-background text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {tab.dotClass && (
                          <span
                            className={cn(
                              "size-2 shrink-0 rounded-full",
                              tab.dotClass
                            )}
                          />
                        )}
                        <span>{tab.label}</span>
                        <span className="font-mono text-[11px] text-muted-foreground/75">
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Search Input (16px on mobile via CSS prevents iOS zoom, clear X button on mobile) */}
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground sm:left-2.5 sm:size-3.5" />
                <Input
                  ref={searchInputRef}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tools..."
                  enterKeyHint="go"
                  className="h-10 rounded-xl bg-muted/40 pl-9 pr-14 sm:h-8 sm:rounded-lg sm:pl-8 sm:text-xs"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      triggerHaptic(5);
                      setSearchQuery("");
                    }}
                    className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground active:scale-90 hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                ) : (
                  <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block">
                    Ctrl K
                  </kbd>
                )}
              </div>
            </div>

            {/* Tools Grid */}
            {filteredTools.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <p className="text-sm font-medium text-foreground">
                  No tools found{searchQuery ? ` for "${searchQuery}"` : ""}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Swipe or tap another category, or clear search.
                </p>
              </div>
            ) : (
              <div
                className={cn(
                  "grid w-full",
                  prefs.compactGrid
                    ? "grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
                    : "grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3"
                )}
              >
                {filteredTools.map((tool: NavToolDef, idx: number) => {
                  const isPinned = prefs.pinnedIds.includes(tool.id);
                  const isRunning = runningIds.includes(tool.id);
                  const isFirstMatch =
                    searchQuery.trim().length > 0 && idx === 0;

                  return (
                    <Card
                      key={tool.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => openAppById(tool.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openAppById(tool.id);
                        }
                      }}
                      className={cn(
                        "cursor-pointer bg-card/60 px-4 py-3.5 transition-all duration-150 ease-out active:scale-[0.98] active:bg-card hover:bg-card hover:ring-foreground/20 sm:py-4",
                        prefs.compactGrid && "px-3.5 py-3",
                        isFirstMatch && "bg-card ring-foreground/30"
                      )}
                    >
                      <div className="flex items-start gap-3.5">
                        <ToolIcon
                          iconKey={tool.iconKey}
                          cat={tool.cat}
                          withChip
                          className={
                            prefs.compactGrid ? "size-4" : "size-[19px]"
                          }
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <h3 className="truncate text-[15px] font-semibold tracking-tight text-foreground">
                                {tool.title}
                              </h3>
                              {isRunning && (
                                <span
                                  title="Active session"
                                  className="size-1.5 shrink-0 rounded-full bg-emerald-400"
                                />
                              )}
                            </div>

                            {/* Generous 36px touch target on mobile without expanding card layout */}
                            <button
                              type="button"
                              aria-label={isPinned ? "Unpin tool" : "Pin tool"}
                              title={isPinned ? "Unpin" : "Pin"}
                              onClick={(e) => {
                                e.stopPropagation();
                                togglePin(tool.id);
                              }}
                              className={cn(
                                "-m-1.5 flex size-8 shrink-0 items-center justify-center rounded-lg transition-all active:scale-90 hover:bg-muted hover:text-foreground",
                                isPinned
                                  ? "text-amber-400 opacity-100"
                                  : "text-muted-foreground opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-45"
                              )}
                            >
                              <Pin
                                className={cn(
                                  "size-3.5",
                                  isPinned && "fill-current"
                                )}
                              />
                            </button>
                          </div>

                          {!prefs.compactGrid && (
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                              {tool.desc}
                            </p>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </main>

          {/* Minimalist Safe-Area Footer */}
          <footer className="border-t pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:px-6">
              <div className="flex items-center gap-2">
                <span className="font-medium text-foreground">NavTools</span>
                <span>v1.06</span>
                <span>·</span>
                <span>Vladyslav Sokol</span>
              </div>
              <div className="flex items-center gap-3 sm:gap-4">
                <span className="font-mono text-[11px]">{storageBadge}</span>
                <button
                  type="button"
                  onClick={() => setVesselModalOpen(true)}
                  className="py-1 transition-colors active:opacity-70 hover:text-foreground"
                >
                  Vessel
                </button>
                <button
                  type="button"
                  onClick={() => setBackupModalOpen(true)}
                  className="py-1 transition-colors active:opacity-70 hover:text-foreground"
                >
                  Backup
                </button>
              </div>
            </div>
          </footer>
        </div>
      )}

      {/* Modals */}
      <VesselProfileModal
        open={vesselModalOpen}
        onOpenChange={setVesselModalOpen}
        vessel={vessel}
        onSave={(next, forceOverwrite) => {
          triggerHaptic(10);
          const saved = saveVesselProfile(next, forceOverwrite);
          setVessel(saved);
          refreshStorageStats();
          showToast("Vessel profile saved", "success");
        }}
      />

      <BackupModal
        open={backupModalOpen}
        onOpenChange={setBackupModalOpen}
        onBeforeRestore={closeAllSessions}
        onToast={showToast}
      />

      <TimeZoneModal
        open={tzModalOpen}
        onOpenChange={setTzModalOpen}
        tzOffset={tzOffset}
        onStepTz={handleStepTz}
        onChangeTz={handleChangeTz}
      />

      {/* Safe-Area Aware Minimal Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "fixed right-4 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-4 z-50 rounded-xl bg-popover px-4 py-2.5 text-center text-xs font-medium text-popover-foreground shadow-lg ring-1 ring-foreground/10 sm:left-auto sm:right-5 sm:text-left",
            toast.type === "error" &&
              "bg-destructive text-destructive-foreground"
          )}
        >
          {toast.msg}
        </div>
      )}
    </>
  );
}
