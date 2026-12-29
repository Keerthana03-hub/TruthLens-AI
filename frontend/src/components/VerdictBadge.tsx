import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  ShieldAlert,
} from 'lucide-react';
import type { VerdictType } from '../types';

interface VerdictBadgeProps {
  verdict: VerdictType;
  size?: 'sm' | 'md' | 'lg';
  showDescription?: boolean;
}

export function VerdictBadge({ verdict, size = 'md', showDescription = false }: VerdictBadgeProps) {
  const configs: Record<
    VerdictType,
    {
      label: string;
      desc: string;
      icon: typeof CheckCircle2;
      badgeClasses: string;
      iconClasses: string;
    }
  > = {
    supported: {
      label: 'Supported',
      desc: 'Corroborated by primary scientific sources and verifiable public data.',
      icon: CheckCircle2,
      badgeClasses:
        'bg-emerald-950/70 text-emerald-300 border-emerald-700/60 dark:bg-emerald-950/80 dark:border-emerald-700/60',
      iconClasses: 'text-emerald-400',
    },
    mostly_supported: {
      label: 'Mostly Supported',
      desc: 'Accurate in premise, though minor details or context may be incomplete.',
      icon: CheckCircle2,
      badgeClasses:
        'bg-teal-950/70 text-teal-300 border-teal-700/60 dark:bg-teal-950/80 dark:border-teal-700/60',
      iconClasses: 'text-teal-400',
    },
    misleading: {
      label: 'Misleading / Missing Context',
      desc: 'True elements presented with omitted facts, creating a deceptive conclusion.',
      icon: AlertTriangle,
      badgeClasses:
        'bg-amber-950/70 text-amber-300 border-amber-700/60 dark:bg-amber-950/80 dark:border-amber-700/60',
      iconClasses: 'text-amber-400',
    },
    contradicted: {
      label: 'Contradicted / Fabricated',
      desc: 'Refuted by verified evidence, official registries, or debunked as false.',
      icon: XCircle,
      badgeClasses:
        'bg-rose-950/70 text-rose-300 border-rose-700/60 dark:bg-rose-950/80 dark:border-rose-700/60',
      iconClasses: 'text-rose-400',
    },
    unverified: {
      label: 'Unverified / Insufficient Evidence',
      desc: 'Inadequate credible documentation exists to confirm or disprove this claim.',
      icon: HelpCircle,
      badgeClasses:
        'bg-slate-800/80 text-slate-300 border-slate-700/80 dark:bg-navy-800 dark:border-navy-700',
      iconClasses: 'text-slate-400',
    },
  };

  const config = configs[verdict] || configs.unverified;
  const IconComponent = config.icon;

  const sizeClasses = {
    sm: 'text-xs px-2.5 py-1 gap-1.5',
    md: 'text-sm px-3 py-1.5 gap-2',
    lg: 'text-base px-4 py-2 gap-2.5',
  }[size];

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  }[size];

  return (
    <div className="inline-flex flex-col gap-1">
      <span
        className={`inline-flex items-center font-medium rounded-full border shadow-sm ${sizeClasses} ${config.badgeClasses}`}
        role="status"
        aria-label={`Verdict: ${config.label}`}
      >
        <IconComponent className={`${iconSizes} ${config.iconClasses} shrink-0`} aria-hidden="true" />
        <span className="tracking-tight">{config.label}</span>
      </span>
      {showDescription && (
        <span className="text-xs text-slate-400 dark:text-slate-400 max-w-sm mt-0.5">
          {config.desc}
        </span>
      )}
    </div>
  );
}

export function VerdictIcon({ verdict, className = 'w-5 h-5' }: { verdict: VerdictType; className?: string }) {
  switch (verdict) {
    case 'supported':
      return <CheckCircle2 className={`${className} text-emerald-400`} />;
    case 'mostly_supported':
      return <CheckCircle2 className={`${className} text-teal-400`} />;
    case 'misleading':
      return <AlertTriangle className={`${className} text-amber-400`} />;
    case 'contradicted':
      return <ShieldAlert className={`${className} text-rose-400`} />;
    case 'unverified':
    default:
      return <HelpCircle className={`${className} text-slate-400`} />;
  }
}
