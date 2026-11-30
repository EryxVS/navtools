"use client";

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
    <div className="flex h-full w-full items-center justify-center p-6">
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

  return (
    <div className="flex h-screen w-full flex-col bg-background">
      {/* Minimal Top Bar */}
      <div className="no-print flex h-12 shrink-0 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur-md">
        <Button
          size="sm"
          variant="ghost"
          onClick={onMinimizeToDashboard}
          className="text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          <span className="hidden sm:inline">Overview</span>
        </Button>

        <span className="text-muted-foreground/30 select-none">/</span>

        {/* Open Session Tabs */}
        <div className="flex flex-1 items-center gap-1 overflow-x-auto px-1">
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
                  "inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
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
                  className="ml-0.5 rounded p-0.5 opacity-60 hover:opacity-100"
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
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggleWatchMode}
            title="Toggle Night-Watch Mode"
            className={cn(
              "text-muted-foreground",
              watchMode === "night" && "bg-accent text-accent-foreground"
            )}
          >
            <Moon className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onOpenVesselModal}
            title="Vessel Profile"
            className="text-muted-foreground"
          >
            <Ship className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => window.print()}
            title="Print"
            className="hidden text-muted-foreground sm:inline-flex"
          >
            <Printer className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              if (activePrimaryId) onSelectPrimary(activePrimaryId);
            }}
            title="Refresh"
            className="hidden text-muted-foreground sm:inline-flex"
          >
            <RotateCw className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggleFullscreen}
            title="Toggle Fullscreen"
            className="hidden text-muted-foreground sm:inline-flex"
          >
            {isFullscreen ? (
              <Minimize2 className="size-4" />
            ) : (
              <Maximize2 className="size-4" />
            )}
          </Button>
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
