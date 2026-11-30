import {
  AlertTriangle,
  Award,
  BookOpen,
  Calculator,
  Calendar,
  Camera,
  ClipboardList,
  Clock,
  Compass,
  FileCode2,
  FileText,
  FolderKanban,
  Globe,
  Radar,
  Radio,
  Route,
  Sun,
  Tag,
  Waves,
  Wind,
  Wrench,
} from "lucide-react";
import type { NavToolDef, ToolCategory } from "@/lib/navtools/registry";
import { cn } from "cn";

const ICON_MAP: Record<
  NavToolDef["iconKey"],
  React.ComponentType<{ className?: string }>
> = {
  route: Route,
  clock: Clock,
  compass: Compass,
  wind: Wind,
  globe: Globe,
  sun: Sun,
  "file-code": FileCode2,
  radar: Radar,
  radio: Radio,
  calculator: Calculator,
  clipboard: ClipboardList,
  waves: Waves,
  "alert-triangle": AlertTriangle,
  "file-text": FileText,
  award: Award,
  wrench: Wrench,
  camera: Camera,
  "book-open": BookOpen,
  tag: Tag,
  "folder-kanban": FolderKanban,
  calendar: Calendar,
};

export const CATEGORY_STYLES: Record<
  ToolCategory,
  { icon: string; badgeBg: string; dot: string }
> = {
  nav: {
    icon: "text-sky-400",
    badgeBg: "bg-sky-400/12 group-hover/card:bg-sky-400/18",
    dot: "bg-sky-400",
  },
  cargo: {
    icon: "text-amber-400",
    badgeBg: "bg-amber-400/12 group-hover/card:bg-amber-400/18",
    dot: "bg-amber-400",
  },
  admin: {
    icon: "text-violet-400",
    badgeBg: "bg-violet-400/12 group-hover/card:bg-violet-400/18",
    dot: "bg-violet-400",
  },
};

export function ToolIcon({
  iconKey,
  cat,
  withChip = false,
  className,
}: {
  iconKey: NavToolDef["iconKey"];
  cat?: ToolCategory;
  withChip?: boolean;
  className?: string;
}) {
  const Icon = ICON_MAP[iconKey] ?? Compass;
  const tone = cat ? CATEGORY_STYLES[cat] : null;

  if (withChip && tone) {
    return (
      <div
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors",
          tone.badgeBg
        )}
      >
        <Icon className={cn("size-[18px] shrink-0", tone.icon, className)} />
      </div>
    );
  }

  return (
    <Icon
      className={cn(
        "size-4 shrink-0 transition-colors",
        tone ? tone.icon : "text-muted-foreground",
        className
      )}
    />
  );
}
