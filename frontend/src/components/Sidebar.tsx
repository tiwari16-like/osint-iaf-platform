import {
  Camera,
  FileText,
  Globe2,
  LayoutDashboard,
  Newspaper,
  ShieldCheck,
  ShieldHalf,
} from "lucide-react";
import type { PageId } from "../types";

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  criticalAlerts: number;
}

const NAV_ITEMS: {
  id: PageId;
  label: string;
  moduleTag: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "dashboard", label: "Command Overview", moduleTag: "SYS", icon: LayoutDashboard },
  { id: "credibility", label: "Source Credibility", moduleTag: "M1", icon: ShieldHalf },
  { id: "feed", label: "OSINT & Social Stack", moduleTag: "M2+M3", icon: Newspaper },
  { id: "media", label: "Media Forensics Lab", moduleTag: "M4", icon: Camera },
  { id: "gis", label: "Tactical GIS Map", moduleTag: "M5", icon: Globe2 },
  { id: "reports", label: "LLM Intel Briefs", moduleTag: "M5", icon: FileText },
];

export function Sidebar({ activePage, onNavigate, criticalAlerts }: SidebarProps) {
  return (
    <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800/90 bg-slate-950/95 flex flex-col justify-between">
      <div className="p-4 space-y-6">
        <div className="flex items-center gap-3 px-2">
          <div className="h-10 w-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
            <ShieldCheck className="h-6 w-6 text-sky-400" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">
              IAF ADITI 4.0 · PS-18
            </p>
            <h1 className="text-sm font-bold text-white leading-tight">MONK EYE OSINT</h1>
          </div>
        </div>

        <nav className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs font-medium transition ${
                  active
                    ? "bg-sky-500/15 text-sky-300 border border-sky-500/35 shadow-sm"
                    : "text-slate-400 hover:bg-slate-900 hover:text-slate-200 border border-transparent"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? "text-sky-400" : "text-slate-500"}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="ml-2 rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 border border-slate-800">
                  {item.moduleTag}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="hidden lg:block p-4 border-t border-slate-800/80 space-y-2">
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Active CIB Alerts</span>
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                criticalAlerts > 0
                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                  : "bg-emerald-500/15 text-emerald-300"
              }`}
            >
              {criticalAlerts} CRIT
            </span>
          </div>
          <p className="text-[11px] text-slate-500">
            Zero-crash adapter mode enabled for air-gapped &amp; live OSINT.
          </p>
        </div>
      </div>
    </aside>
  );
}
