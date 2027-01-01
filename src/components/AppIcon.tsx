import React from 'react';
import {
  Accessibility,
  Armchair,
  AudioLines,
  BriefcaseBusiness,
  CalendarCheck2,
  FileSignature,
  Folder,
  Globe2,
  Images,
  LayoutGrid,
  Mail,
  Send,
  Truck,
  Wallet,
  Zap,
} from 'lucide-react';
import type { AppId } from '../types';
import { APP_META, getAppLabel, type FolderDef } from '../lib/appCatalog';
import { useWorkspace } from '../contexts/WorkspaceContext';

const ICONS: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number; size?: number }>> = {
  Accessibility,
  Armchair,
  AudioLines,
  BriefcaseBusiness,
  CalendarCheck2,
  FileSignature,
  Globe2,
  Images,
  LayoutGrid,
  Mail,
  Send,
  Truck,
  Wallet,
  Zap,
};

interface AppIconProps {
  appId: AppId;
  size?: number;
  showLabel?: boolean;
  badge?: string | number | null;
  labelOverride?: string;
  className?: string;
}

export function AppIcon({ appId, size = 60, showLabel = true, badge, labelOverride, className = '' }: AppIconProps) {
  const { mode } = useWorkspace();
  const meta = APP_META[appId];
  const IconComp = ICONS[meta.icon] || Zap;
  const label = labelOverride || getAppLabel(appId, mode);

  return (
    <div className={`group flex flex-col items-center gap-2 ${className}`}>
      <div className="relative">
        <div
          className="squircle-icon flex items-center justify-center text-white"
          style={{ width: size, height: size, background: meta.gradient }}
        >
          <IconComp size={Math.round(size * 0.5)} strokeWidth={1.85} className="relative z-10 drop-shadow-sm" />
        </div>
        {badge !== undefined && badge !== null && badge !== 0 && badge !== '' && (
          <span
            className="absolute -top-1.5 -right-1.5 z-20 flex min-w-[21px] items-center justify-center rounded-full bg-[#ff3b30] px-1.5 py-0.5 text-[11px] font-semibold text-white shadow-sm ring-2 ring-white"
            aria-label={`${badge} notifications`}
          >
            {badge}
          </span>
        )}
      </div>
      {showLabel && (
        <span className="max-w-[110px] text-center text-[12px] leading-tight font-medium text-[#1d1d1f] drop-shadow-[0_1px_4px_rgba(255,255,255,0.95)]">
          {label.replace(' & financement', '').replace(' intelligente', '').replace(' — Guide intelligent', '').replace('Carnet ', '').replace(' synchronisés', '')}
        </span>
      )}
    </div>
  );
}

export function FolderIcon({ folder, size = 64 }: { folder: FolderDef; size?: number }) {
  const previewApps = folder.apps.slice(0, 4);
  return (
    <div className="group flex flex-col items-center gap-2">
      <div
        className="squircle-icon relative flex items-center justify-center"
        style={{
          width: size,
          height: size,
          background: '#ffffff',
          border: `1px solid ${folder.color}26`,
        }}
      >
        <div className="grid grid-cols-2 gap-1 p-2">
          {previewApps.map((appId) => {
            const meta = APP_META[appId];
            const IconComp = ICONS[meta.icon] || Folder;
            return (
              <div
                key={appId}
                className="flex items-center justify-center rounded-[5px] text-white"
                style={{
                  width: Math.round(size * 0.25),
                  height: Math.round(size * 0.25),
                  background: meta.gradient,
                }}
              >
                <IconComp size={Math.round(size * 0.15)} strokeWidth={2} />
              </div>
            );
          })}
        </div>
      </div>
      <span className="text-[12px] font-medium text-[#1d1d1f] drop-shadow-[0_1px_4px_rgba(255,255,255,0.95)]">{folder.label}</span>
    </div>
  );
}
