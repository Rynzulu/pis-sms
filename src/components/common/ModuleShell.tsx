import React from 'react';

export type ModuleAccent =
  | 'indigo'
  | 'emerald'
  | 'sky'
  | 'amber'
  | 'violet'
  | 'blue'
  | 'teal'
  | 'rose';

export interface ModuleSubTabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

interface AccentTheme {
  topBar: string;
  headerBg: string;
  iconBox: string;
  eyebrow: string;
  activeTab: string;
  activeBadge: string;
  cardHover: string;
  cardIcon: string;
  cardBadge: string;
}

export const MODULE_ACCENT_STYLES: Record<ModuleAccent, AccentTheme> = {
  indigo: {
    topBar: 'zambia-flag-bar',
    headerBg: 'bg-white/10',
    iconBox: 'bg-[#0F234E] text-white',
    eyebrow: 'text-sky-300',
    activeTab: 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs',
    activeBadge: 'bg-[#0F234E] text-white',
    cardHover: 'hover:border-white/50 hover:bg-white/20',
    cardIcon: 'bg-blue-100 text-[#0F234E]',
    cardBadge: 'bg-blue-50 text-[#0F234E] border-blue-200',
  },
  emerald: {
    topBar: 'zambia-flag-bar',
    headerBg: 'bg-white/10',
    iconBox: 'bg-[#198A00] text-white',
    eyebrow: 'text-emerald-300',
    activeTab: 'bg-[#198A00] text-white border-[#198A00] shadow-xs',
    activeBadge: 'bg-[#136800] text-white',
    cardHover: 'hover:border-white/50 hover:bg-white/20',
    cardIcon: 'bg-emerald-100 text-[#136800]',
    cardBadge: 'bg-emerald-50 text-[#136800] border-emerald-200',
  },
  sky: {
    topBar: 'bg-gradient-to-r from-sky-600 via-cyan-600 to-sky-500',
    headerBg: 'bg-white/10',
    iconBox: 'bg-sky-600 text-white',
    eyebrow: 'text-sky-300',
    activeTab: 'bg-sky-600 text-white border-sky-600 shadow-xs',
    activeBadge: 'bg-sky-500 text-white',
    cardHover: 'hover:border-white/50 hover:bg-white/20',
    cardIcon: 'bg-sky-100 text-sky-700',
    cardBadge: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  amber: {
    topBar: 'bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500',
    headerBg: 'bg-white/10',
    iconBox: 'bg-amber-600 text-white',
    eyebrow: 'text-amber-300',
    activeTab: 'bg-amber-600 text-white border-amber-600 shadow-xs',
    activeBadge: 'bg-amber-500 text-white',
    cardHover: 'hover:border-white/50 hover:bg-white/20',
    cardIcon: 'bg-amber-100 text-amber-800',
    cardBadge: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  violet: {
    topBar: 'bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-500',
    headerBg: 'bg-white/10',
    iconBox: 'bg-violet-600 text-white',
    eyebrow: 'text-violet-300',
    activeTab: 'bg-violet-600 text-white border-violet-600 shadow-xs',
    activeBadge: 'bg-violet-500 text-white',
    cardHover: 'hover:border-white/50 hover:bg-white/20',
    cardIcon: 'bg-violet-100 text-violet-700',
    cardBadge: 'bg-violet-50 text-violet-800 border-violet-200',
  },
  blue: {
    topBar: 'bg-gradient-to-r from-[#0B1938] via-[#1D4ED8] to-[#0F234E]',
    headerBg: 'bg-white/10',
    iconBox: 'bg-[#1D4ED8] text-white',
    eyebrow: 'text-blue-300',
    activeTab: 'bg-[#0F234E] text-white border-[#0F234E] shadow-xs',
    activeBadge: 'bg-[#1D4ED8] text-white',
    cardHover: 'hover:border-white/50 hover:bg-white/20',
    cardIcon: 'bg-blue-100 text-[#1D4ED8]',
    cardBadge: 'bg-blue-50 text-[#0F234E] border-blue-200',
  },
  teal: {
    topBar: 'bg-gradient-to-r from-teal-600 via-emerald-600 to-teal-500',
    headerBg: 'bg-white/10',
    iconBox: 'bg-teal-600 text-white',
    eyebrow: 'text-teal-300',
    activeTab: 'bg-teal-600 text-white border-teal-600 shadow-xs',
    activeBadge: 'bg-teal-500 text-white',
    cardHover: 'hover:border-white/50 hover:bg-white/20',
    cardIcon: 'bg-teal-100 text-teal-700',
    cardBadge: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  rose: {
    topBar: 'bg-gradient-to-r from-rose-600 via-pink-600 to-rose-500',
    headerBg: 'bg-white/10',
    iconBox: 'bg-rose-600 text-white',
    eyebrow: 'text-rose-300',
    activeTab: 'bg-rose-600 text-white border-rose-600 shadow-xs',
    activeBadge: 'bg-rose-500 text-white',
    cardHover: 'hover:border-white/50 hover:bg-white/20',
    cardIcon: 'bg-rose-100 text-rose-700',
    cardBadge: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

interface ModuleShellProps {
  eyebrow?: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  accent?: ModuleAccent;
  tabs?: ModuleSubTabItem[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  rightSlot?: React.ReactNode;
  children?: React.ReactNode;
}

export const ModuleShell: React.FC<ModuleShellProps> = ({
  eyebrow,
  title,
  description,
  icon,
  accent = 'indigo',
  tabs,
  activeTab,
  onTabChange,
  rightSlot,
  children,
}) => {
  const theme = MODULE_ACCENT_STYLES[accent];
  const hasTabs = Boolean(tabs && tabs.length > 0 && onTabChange);

  return (
    <div className="space-y-4">
      <div className="bg-white/10 backdrop-blur-md rounded-xl border border-white/30 overflow-hidden shadow-2xl">
        <div className={`h-[3px] w-full ${theme.topBar}`} aria-hidden="true" />
        <div className="px-4 sm:px-6 py-4 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${theme.iconBox}`}>
                {icon}
              </div>
              <div className="min-w-0">
                {eyebrow && (
                  <div className={`text-[11px] font-semibold tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] ${theme.eyebrow}`}>
                    {eyebrow}
                  </div>
                )}
                <h2 className="text-base sm:text-lg font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] truncate">{title}</h2>
                <p className="text-xs text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] line-clamp-2 mt-0.5">{description}</p>
              </div>
            </div>
            {rightSlot && <div className="flex flex-wrap items-center gap-2 shrink-0">{rightSlot}</div>}
          </div>

          {hasTabs && (
            <div className="flex items-center gap-1.5 overflow-x-auto pt-3 border-t border-white/20 pb-0.5">
              {tabs!.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange!(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isActive
                        ? theme.activeTab
                        : 'bg-white/15 text-white border-white/30 hover:bg-white/25 hover:text-white'
                    }`}
                  >
                    {tab.icon && <span className="shrink-0">{tab.icon}</span>}
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                          isActive ? theme.activeBadge : 'bg-white/20 border border-white/30 text-white'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {children}
    </div>
  );
};
