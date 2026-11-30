"use client";

import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  exportGlobalSuiteBackup,
  formatByteSize,
  importGlobalSuiteBackup,
  scanStorageBreakdown,
  type StorageBreakdown,
} from "@/lib/navtools/backup";
import {
  formatUtcAndShipLmt,
  type VesselProfile,
} from "@/lib/navtools/storage";

/* -------------------------------------------------------------------------- */
/* 1. GLOBAL VESSEL PROFILE MODAL                                             */
/* -------------------------------------------------------------------------- */
export function VesselProfileModal({
  open,
  onOpenChange,
  vessel,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vessel: VesselProfile;
  onSave: (next: VesselProfile, forceOverwrite: boolean) => void;
}) {
  const [vesselName, setVesselName] = useState(vessel.vesselName);
  const [voyageNo, setVoyageNo] = useState(vessel.voyageNo);
  const [imo, setImo] = useState(vessel.imo);
  const [forceOverwrite, setForceOverwrite] = useState(true);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      setVesselName(vessel.vesselName);
      setVoyageNo(vessel.voyageNo);
      setImo(vessel.imo);
    });
    return () => cancelAnimationFrame(frame);
  }, [open, vessel]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Global Vessel Profile</DialogTitle>
          <DialogDescription>
            Updates <strong>instantly</strong> across all open tabs and
            background tools via local BroadcastChannel without closing them.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Vessel Name
            </label>
            <Input
              value={vesselName}
              onChange={(e) => setVesselName(e.target.value)}
              placeholder="e.g. M/V ULSAN EXPRESS"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Current Voyage No.
              </label>
              <Input
                value={voyageNo}
                onChange={(e) => setVoyageNo(e.target.value)}
                placeholder="e.g. 639E"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Call Sign / IMO
              </label>
              <Input
                value={imo}
                onChange={(e) => setImo(e.target.value)}
                placeholder="e.g. 9613020"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={forceOverwrite}
              onChange={(e) => setForceOverwrite(e.target.checked)}
              className="size-4 accent-primary"
            />
            <span>Overwrite existing fields in open tabs</span>
          </label>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              onSave(
                {
                  vesselName: vesselName.trim(),
                  voyageNo: voyageNo.trim(),
                  imo: imo.trim(),
                },
                forceOverwrite
              );
              onOpenChange(false);
            }}
          >
            Save &amp; Sync
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. UNIVERSAL SUITE BACKUP & RESTORE MODAL                                  */
/* -------------------------------------------------------------------------- */
export function BackupModal({
  open,
  onOpenChange,
  onBeforeRestore,
  onToast,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBeforeRestore: () => void;
  onToast: (msg: string, type?: "success" | "error") => void;
}) {
  const [breakdown, setBreakdown] = useState<StorageBreakdown | null>(null);
  const [includeMedia, setIncludeMedia] = useState(false);
  const [smartMerge, setSmartMerge] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [pendingRestoreJson, setPendingRestoreJson] = useState<string | null>(
    null
  );
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      scanStorageBreakdown().then((data) => {
        setBreakdown(data);
        setRestoreError(null);
      });
    }
  }, [open]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const bytes = await exportGlobalSuiteBackup(includeMedia);
      onOpenChange(false);
      onToast(`Suite Backup downloaded (${formatByteSize(bytes)})!`, "success");
    } finally {
      setExporting(false);
    }
  };

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = String(e.target?.result || "");
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new Error("Invalid backup structure");
        }
        setPendingRestoreJson(text);
      } catch (err) {
        setRestoreError(
          err instanceof Error ? err.message : "Invalid JSON backup file"
        );
        onToast("Restore failed: invalid backup file", "error");
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.readAsText(file);
  };

  const confirmRestore = async () => {
    if (!pendingRestoreJson) return;
    try {
      onBeforeRestore();
      await importGlobalSuiteBackup(pendingRestoreJson, smartMerge);
      setPendingRestoreJson(null);
      onOpenChange(false);
      onToast("NavTools Suite restored! Reloading...", "success");
      setTimeout(() => window.location.reload(), 600);
    } catch (err) {
      setRestoreError(
        err instanceof Error ? err.message : "Failed to restore backup"
      );
      setPendingRestoreJson(null);
      onToast("Restore failed", "error");
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Universal Suite Backup &amp; Restore</DialogTitle>
            <DialogDescription>
              Backs up <strong>LocalStorage keys AND IndexedDB databases</strong>{" "}
              across all tools locally — 100% offline.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1 rounded-lg bg-muted/50 p-3 font-mono text-xs text-muted-foreground">
            {!breakdown ? (
              <div>Scanning LocalStorage &amp; IndexedDB sizes...</div>
            ) : (
              <>
                <div>
                  <strong className="text-foreground">LocalStorage:</strong>{" "}
                  {formatByteSize(breakdown.localStorageBytes)} (
                  {breakdown.localStorageKeys} keys)
                </div>
                {breakdown.idbEntries.length > 0 ? (
                  breakdown.idbEntries.map((d) => (
                    <div key={d.name}>
                      <strong className="text-foreground">IDB:</strong>{" "}
                      <code className="text-foreground">{d.name}</code> —{" "}
                      {formatByteSize(d.bytes)}
                    </div>
                  ))
                ) : (
                  <div>
                    <strong className="text-foreground">IndexedDB:</strong> 0
                    active databases
                  </div>
                )}
              </>
            )}
          </div>

          {restoreError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {restoreError}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Button
              onClick={handleExport}
              disabled={exporting}
              className="w-full"
            >
              {exporting
                ? "Archiving All Tools..."
                : "Download Complete Suite Backup (.JSON)"}
            </Button>

            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="w-full"
            >
              Restore Suite from Backup File
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
          </div>

          <div className="space-y-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={includeMedia}
                onChange={(e) => setIncludeMedia(e.target.checked)}
                className="size-4 accent-primary"
              />
              <span>
                Include Photos, PDFs &amp; Binary Blobs (Photo Report &amp;
                Attachments)
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={smartMerge}
                onChange={(e) => setSmartMerge(e.target.checked)}
                className="size-4 accent-primary"
              />
              <span>
                Smart Merge on Restore (Keep newer{" "}
                <code className="text-foreground">last_updated</code>)
              </span>
            </label>
          </div>

          <DialogFooter className="items-center sm:justify-between">
            <span className="text-xs text-muted-foreground">
              {breakdown
                ? `${breakdown.localStorageKeys} LS keys + ${breakdown.idbEntries.length} IDBs`
                : "Scanning..."}
            </span>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* In-App Confirmation Dialog */}
      <Dialog
        open={Boolean(pendingRestoreJson)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setPendingRestoreJson(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {smartMerge ? "Smart Merge Restore" : "Full Suite Overwrite"}
            </DialogTitle>
            <DialogDescription>
              {smartMerge
                ? "Smart Merge will supplement existing data and update records with newer timestamps. Proceed with restore?"
                : "Full Restore will overwrite all local tool settings and IndexedDB databases from this backup file. Proceed?"}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPendingRestoreJson(null)}
            >
              Cancel
            </Button>
            <Button
              variant={smartMerge ? "default" : "destructive"}
              onClick={confirmRestore}
            >
              {smartMerge ? "Merge Backup" : "Overwrite & Restore"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. SHIP'S TIME ZONE MODAL                                                  */
/* -------------------------------------------------------------------------- */
export function TimeZoneModal({
  open,
  onOpenChange,
  tzOffset,
  onStepTz,
  onChangeTz,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tzOffset: number;
  onStepTz: (delta: number) => void;
  onChangeTz: (val: number) => void;
}) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => setNow(new Date()));
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(id);
    };
  }, [open]);

  const clock = now
    ? formatUtcAndShipLmt(now, tzOffset)
    : {
        utcStr: "--:--:-- Z",
        lmtTime: "--:--",
        lmtFull: "--:-- LMT (UTC +00:00)",
        tzLabel: "UTC +00:00",
      };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Ship&apos;s Time Zone</DialogTitle>
          <DialogDescription>
            Adjust Ship&apos;s Local Mean Time (LMT) offset relative to UTC.
            Syncs across all bridge tools.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-3 font-mono">
          <div>
            <div className="text-[11px] text-muted-foreground">UTC Time</div>
            <div className="text-base font-bold text-foreground">
              {clock.utcStr}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">
              Ship LMT ({clock.tzLabel})
            </div>
            <div className="text-base font-bold text-foreground">
              {clock.lmtTime}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onStepTz(-0.5)}
            className="font-mono"
          >
            -0.5h
          </Button>
          <Input
            type="number"
            step={0.5}
            min={-12}
            max={14}
            value={tzOffset}
            onChange={(e) => onChangeTz(parseFloat(e.target.value))}
            className="w-20 text-center font-mono text-sm"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => onStepTz(0.5)}
            className="font-mono"
          >
            +0.5h
          </Button>
        </div>

        <DialogFooter className="sm:justify-between">
          <Button variant="outline" size="sm" onClick={() => onChangeTz(0)}>
            Reset to UTC 0
          </Button>
          <Button size="sm" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
