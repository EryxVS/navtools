"use client";

import { useRef, useState } from "react";
import {
  ArrowLeft,
  Maximize2,
  Minimize2,
  Moon,
  Printer,
  RotateCw,
  Ship,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ToolIcon } from "./ToolIcon";
import { TOOLS_REGISTRY, type NavToolDef } from "@/lib/navtools/registry";
import type { VesselProfile, WatchMode } from "@/lib/navtools/storage";
import { cn } from "cn";

interface AppViewerProps {
  runningIds: string[];
  activePrimaryId: string | null;
  activeSplitId: string | null;
  vessel: VesselProfile;
  tzOffset: number;
  watchMode: WatchMode;
  isFullscreen: boolean;
  onMinimizeToDashboard: () => void;
  onSelectPrimary: (id: string) => void;
  onCloseSession: (id: string) => void;
  onToggleSplit: (id: string | null) => void;
  onToggleWatchMode: () => void;
  onOpenVesselModal: () => void;
  onToggleFullscreen: () => void;
}

function ToolWorkspacePane({
  tool,
  vessel,
  tzOffset,
}: {
  tool: NavToolDef;
  vessel: VesselProfile;
  tzOffset: number;
}) {
  return (
    <div className="flex h-full w-full items-center justify-center overflow-y-auto overscroll-contain p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6">
      <Card className="w-full max-w-md bg-card/60">
        <CardHeader>
          <div className="flex items-center gap-3">
            <ToolIcon iconKey={tool.iconKey} cat={tool.cat} withChip />
            <div>
              <CardTitle className="text-base font-semibold">
                {tool.title}
              </CardTitle>
              <CardDescription className="mt-0.5 text-xs">
                {tool.desc}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-muted-foreground">
          <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-lg bg-muted/50 p-3 font-mono">
            <div>
              Vessel:{" "}
              <span className="text-foreground">
                {vessel.vesselName || "Unset"}
              </span>
            </div>
            <div>
              Voyage:{" "}
              <span className="text-foreground">{vessel.voyageNo || "—"}</span>
            </div>
            <div>
              TZ:{" "}
              <span className="text-foreground">
                UTC {tzOffset >= 0 ? `+${tzOffset}` : tzOffset}h
              </span>
            </div>
          </div>
          <p>
            Module <code className="text-foreground">{tool.id}</code> session is
            active and ready for migration.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function AppViewer({
  runningIds,
  activePrimaryId,
  activeSplitId,
  vessel,
  tzOffset,
  watchMode,
  isFullscreen,
  onMinimizeToDashboard,
  onSelectPrimary,
  onCloseSession,
  onToggleSplit,
  onToggleWatchMode,
  onOpenVesselModal,
  onToggleFullscreen,
}: AppViewerProps) {
  const primaryTool = TOOLS_REGISTRY.find((t) => t.id === activePrimaryId);
  const splitTool = activeSplitId
    ? TOOLS_REGISTRY.find((t) => t.id === activeSplitId)
    : null;

  // Interactive native iOS-style edge swipe-back gesture
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDraggingEdge, setIsDraggingEdge] = useState(false);
  const edgeTouchRef = useRef<{
    startX: number;
    startY: number;
    lockedHorizontal: boolean | null;
  } | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const x = e.touches[0].clientX;
    if (x > 40) {
      edgeTouchRef.current = null;
      return;
    }
    edgeTouchRef.current = {
      startX: x,
      startY: e.touches[0].clientY,
      lockedHorizontal: null,
    };
  };

  const onTouchMove = (e: React.TouchEvent) => {
    const state = edgeTouchRef.current;
    if (!state || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - state.startX;
    const dy = Math.abs(e.touches[0].clientY - state.startY);

    if (state.lockedHorizontal === null) {
      if (Math.abs(dx) > 8 || dy > 8) {
        state.lockedHorizontal = dx > dy * 1.4;
      }
    }

    if (state.lockedHorizontal && dx > 0) {
      setIsDraggingEdge(true);
      setDragOffsetX(Math.min(dx, window.innerWidth));
    }
  };

  const onTouchEnd = () => {
    const state = edgeTouchRef.current;
    edgeTouchRef.current = null;
    if (!state || !isDraggingEdge) {
      setDragOffsetX(0);
      setIsDraggingEdge(false);
      return;
    }

    if (dragOffsetX > 90) {
      setDragOffsetX(0);
      setIsDraggingEdge(false);
      onMinimizeToDashboard();
    } else {
      setDragOffsetX(0);
      setIsDraggingEdge(false);
    }
  };

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      style={
        dragOffsetX > 0
          ? {
              transform: `translate3d(${dragOffsetX}px, 0, 0)`,
              opacity: Math.max(0.45, 1 - dragOffsetX / 420),
            }
          : undefined
      }
      className={cn(
        "flex h-dvh w-full flex-col bg-background will-change-transform",
        !isDraggingEdge && "transition-[transform,opacity] duration-200 ease-out"
      )}
    >
      {/* Safe-Area Top Bar */}
      <div className="no-print shrink-0 border-b bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="flex h-12 items-center gap-1.5 px-3 sm:gap-2 sm:px-4">
          <Button
            size="sm"
            variant="ghost"
            onClick={onMinimizeToDashboard}
            className="min-h-9 px-2.5 text-muted-foreground active:scale-95 hover:text-foreground"
          >
            <ArrowLeft className="size-4 sm:size-3.5" />
            <span className="hidden sm:inline">Overview</span>
          </Button>

          <span className="text-muted-foreground/30 select-none">/</span>

          {/* Open Session Tabs */}
          <div className="no-scrollbar flex flex-1 items-center gap-1 overflow-x-auto px-1">
            {runningIds.map((id, idx) => {
              const tool = TOOLS_REGISTRY.find((t) => t.id === id);
              if (!tool) return null;
              const isActive = id === activePrimaryId;
              return (
                <div
                  key={id}
                  role="button"
                  tabIndex={0}
                  title={`Switch to ${tool.title} (Alt+${idx + 1})`}
                  onClick={() => onSelectPrimary(id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectPrimary(id);
                    }
                  }}
                  className={cn(
                    "inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-all active:scale-95",
                    isActive
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}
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
                      onCloseSession(id);
                    }}
                    className="-mr-1 ml-0.5 flex size-6 items-center justify-center rounded-md opacity-65 active:bg-muted hover:opacity-100"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Split Screen Selector (Desktop) */}
          <select
            value={activeSplitId || ""}
            onChange={(e) => onToggleSplit(e.target.value || null)}
            title="Open a second tool side-by-side"
            className="hidden h-7 rounded-md bg-muted/50 px-2 text-xs text-muted-foreground outline-none transition-colors hover:text-foreground focus:ring-1 focus:ring-ring lg:block"
          >
            <option value="">Split view</option>
            {TOOLS_REGISTRY.filter((t) => t.id !== activePrimaryId).map((t) => (
              <option key={t.id} value={t.id}>
                Split: {t.title}
              </option>
            ))}
          </select>

          {/* Ghost Action Buttons */}
          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleWatchMode}
              title="Toggle Night-Watch Mode"
              className={cn(
                "size-9 text-muted-foreground active:scale-95",
                watchMode === "night" && "bg-accent text-accent-foreground"
              )}
            >
              <Moon className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onOpenVesselModal}
              title="Vessel Profile"
              className="size-9 text-muted-foreground active:scale-95"
            >
              <Ship className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => window.print()}
              title="Print"
              className="hidden size-9 text-muted-foreground active:scale-95 sm:inline-flex"
            >
              <Printer className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                if (activePrimaryId) onSelectPrimary(activePrimaryId);
              }}
              title="Refresh"
              className="hidden size-9 text-muted-foreground active:scale-95 sm:inline-flex"
            >
              <RotateCw className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleFullscreen}
              title="Toggle Fullscreen"
              className="hidden size-9 text-muted-foreground active:scale-95 sm:inline-flex"
            >
              {isFullscreen ? (
                <Minimize2 className="size-4" />
              ) : (
                <Maximize2 className="size-4" />
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Workspace Stage */}
      <div
        className={cn(
          "grid flex-1 overflow-hidden",
          splitTool
            ? "grid-cols-1 lg:grid-cols-2 lg:divide-x"
            : "grid-cols-1"
        )}
      >
        {primaryTool && (
          <ToolWorkspacePane
            tool={primaryTool}
            vessel={vessel}
            tzOffset={tzOffset}
          />
        )}
        {splitTool && (
          <div className="hidden h-full lg:block">
            <ToolWorkspacePane
              tool={splitTool}
              vessel={vessel}
              tzOffset={tzOffset}
            />
          </div>
        )}
      </div>
    </div>
  );
}
