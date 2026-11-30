"use client";

import { useEffect, useState } from "react";
import {
  Compass,
  Database,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatUtcAndShipLmt,
  type VesselProfile,
  type WatchMode,
} from "@/lib/navtools/storage";
import { cn } from "cn";

interface HeaderProps {
  vessel: VesselProfile;
  tzOffset: number;
  watchMode: WatchMode;
  compactGrid: boolean;
  isFullscreen: boolean;
  onOpenVesselModal: () => void;
  onOpenBackupModal: () => void;
  onOpenTzModal: () => void;
  onToggleWatchMode: () => void;
  onToggleCompactGrid: () => void;
  onToggleFullscreen: () => void;
}

export function Header({
  vessel,
  tzOffset,
  watchMode,
  compactGrid,
  isFullscreen,
  onOpenVesselModal,
  onOpenBackupModal,
  onOpenTzModal,
  onToggleWatchMode,
  onToggleCompactGrid,
  onToggleFullscreen,
}: HeaderProps) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setNow(new Date()));
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(id);
    };
  }, []);

  const clock = now
    ? formatUtcAndShipLmt(now, tzOffset)
    : {
        utcStr: "--:--:-- Z",
        lmtTime: "--:--",
        lmtFull: "--:-- LMT",
        tzLabel: "UTC +00:00",
      };

  const vesselSummary = vessel.vesselName
    ? [vessel.vesselName, vessel.voyageNo && `Voy ${vessel.voyageNo}`]
        .filter(Boolean)
        .join(" · ")
    : "Set vessel";

  return (
    <header className="sticky top-0 z-30 w-full border-b bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        {/* Brand + Vessel Breadcrumb */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex shrink-0 items-center gap-2 text-base font-semibold tracking-tight text-foreground">
            <div className="flex size-7 items-center justify-center rounded-md bg-sky-400/15 text-sky-400">
              <Compass className="size-4" />
            </div>
            <span>NavTools</span>
          </div>

          <span className="text-muted-foreground/40 select-none">/</span>

          <button
            type="button"
            onClick={onOpenVesselModal}
            title="Edit Global Vessel Profile"
            className="min-h-9 truncate rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground transition-all active:scale-95 active:bg-muted hover:bg-muted hover:text-foreground"
          >
            {vesselSummary}
          </button>
        </div>

        {/* Right Controls (40px+ touch targets on mobile) */}
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            onClick={onOpenTzModal}
            title="Adjust Ship's Time Zone"
            className="mr-0.5 flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-1.5 font-mono text-xs text-muted-foreground transition-all active:scale-95 active:bg-muted hover:bg-muted hover:text-foreground sm:mr-1"
          >
            <span className="font-medium text-foreground">{clock.utcStr}</span>
            <span className="hidden text-muted-foreground/50 sm:inline">·</span>
            <span className="hidden sm:inline">{clock.lmtTime} LMT</span>
          </button>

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
            onClick={onToggleCompactGrid}
            title="Toggle Compact View"
            className={cn(
              "size-9 text-muted-foreground active:scale-95",
              compactGrid && "bg-accent text-accent-foreground"
            )}
          >
            <LayoutGrid className="size-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenBackupModal}
            title="Local Backup & Restore"
            className="size-9 text-muted-foreground active:scale-95"
          >
            <Database className="size-4" />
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
    </header>
  );
}
