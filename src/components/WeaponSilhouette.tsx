import type { TacticalId, WeaponId } from '../game/types';

export function TacticalSilhouette({
  id,
  active,
  className = 'w-5 h-5 shrink-0',
}: {
  id: TacticalId;
  active: boolean;
  className?: string;
}) {
  const fill = active ? '#0f172a' : '#cbd5e1';
  const accent = active ? '#0f172a' : id === 'frag' ? '#facc15' : id === 'smoke' ? '#22d3ee' : '#60a5fa';

  if (id === 'frag') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M10 3h4v2.5h-4zM14 4.5h3.5l1 5.5h-1.8l-.8-4H14z" fill={fill} />
        <circle cx="8" cy="5.5" r="2" fill="none" stroke={fill} strokeWidth="1.4" />
        <ellipse cx="12" cy="14" rx="5.5" ry="6.5" fill={fill} />
        <rect x="7.2" y="10.5" width="9.6" height="1.8" rx="0.6" fill={accent} />
      </svg>
    );
  }
  if (id === 'smoke') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M10 3h4v2.5h-4zM14 4.5h3v5h-1.6l-.6-3.6H14z" fill={fill} />
        <circle cx="8" cy="5.5" r="1.9" fill="none" stroke={fill} strokeWidth="1.4" />
        <rect x="7.5" y="6.5" width="9" height="14.5" rx="1.6" fill={fill} />
        <rect x="7.5" y="10" width="9" height="2.4" fill={accent} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M10 3h4v2.2h-4zM14 4.5h2.8l.8 4.8h-1.5l-.5-3.4H14z" fill={fill} />
      <circle cx="8" cy="5.2" r="1.8" fill="none" stroke={fill} strokeWidth="1.4" />
      <rect x="8.2" y="6.2" width="7.6" height="14.6" rx="1.2" fill={fill} />
      <rect x="8.2" y="9.2" width="7.6" height="2" fill={accent} />
      <circle cx="10.5" cy="14" r="1" fill={accent} />
      <circle cx="13.5" cy="14" r="1" fill={accent} />
      <circle cx="12" cy="17" r="1" fill={accent} />
    </svg>
  );
}

export function WeaponSilhouette({
  id,
  active,
  className = 'w-12 h-5 shrink-0',
}: {
  id: WeaponId;
  active: boolean;
  className?: string;
}) {
  const stroke = active ? '#0f172a' : '#cbd5e1';
  const fill = active ? '#0f172a' : '#94a3b8';

  if (id === 'm4') {
    return (
      <svg viewBox="0 0 64 24" className={className} aria-hidden="true">
        <path
          d="M4 11h14l3-3h15l2 2h18v2.5H38l-2 2h-7l-2 6h-3l1.5-6H21l-3 5h-3l2-5H6l-2 4H2V11h2z"
          fill={fill}
        />
        <path d="M25 6h9v2h-9z" fill={stroke} />
        <path d="M29 14l-2 7h3.5l2-7z" fill={stroke} />
      </svg>
    );
  }
  if (id === 'ak74') {
    return (
      <svg viewBox="0 0 64 24" className={className} aria-hidden="true">
        <path
          d="M3 15l12-4h24l2 1.5h17v2H40l-3 2H26l-2 5h-3l1.5-5H17l-11 4L3 15z"
          fill={fill}
        />
        <path d="M29 15c1 3 2.5 5.5 4.5 7l-3 1c-2-2-3.5-4.5-4.5-8z" fill={stroke} />
      </svg>
    );
  }
  if (id === 'm11a1') {
    return (
      <svg viewBox="0 0 64 24" className={className} aria-hidden="true">
        <path d="M12 10h8v2h18v5H28l-2 6h-4l2-6h-6v-5h-6v3h-2v-5h2z" fill={fill} />
        <path d="M38 12h12v2.5H38z" fill={stroke} />
      </svg>
    );
  }
  if (id === 'kar98k') {
    return (
      <svg viewBox="0 0 64 24" className={className} aria-hidden="true">
        <path
          d="M2 16l16-4h16l3-1h23v1.8H38l-3 1.2H22l-16 4L2 16z"
          fill={fill}
        />
        <circle cx="28" cy="10" r="1.4" fill={stroke} />
      </svg>
    );
  }
  if (id === 'm870') {
    return (
      <svg viewBox="0 0 64 24" className={className} aria-hidden="true">
        <path
          d="M3 16l13-4h14v-1.2h28v2H32v2.2h16v2.6H32l-4 0.4-3 3h-3l2-3-5-0.4L5 18.5 3 16z"
          fill={fill}
        />
        <rect x="33" y="13.8" width="12" height="3" rx="0.8" fill={stroke} />
      </svg>
    );
  }
  if (id === 'stg44') {
    return (
      <svg viewBox="0 0 64 24" className={className} aria-hidden="true">
        <path
          d="M3 12l15-2h19l2 1.2h19v1.8H39l-3 2H26l-2 5h-3l1.2-5H18L4 16 3 12z"
          fill={fill}
        />
        <path d="M29 14c1.2 3.2 3 6 5.2 7.5l-3.2 1.2c-2.2-2-3.8-4.8-5-8.7z" fill={stroke} />
      </svg>
    );
  }
  if (id === 'uzi') {
    return (
      <svg viewBox="0 0 64 24" className={className} aria-hidden="true">
        <path d="M8 10h11l1-2h21v2h13v2.2H41v2.8H29l-2 7h-4l2-7h-6l-9 3-2-2 8-3.5V10z" fill={fill} />
        <path d="M25 14h3.5v8.5H25z" fill={stroke} />
      </svg>
    );
  }
  if (id === 'tommy') {
    return (
      <svg viewBox="0 0 64 24" className={className} aria-hidden="true">
        <path
          d="M3 17l13-5h22v1.2h20v2H40v2.2H27l-2 5h-3l1.5-5H19l-14 4-2-4z"
          fill={fill}
        />
        <circle cx="33" cy="17.5" r="4.2" fill={stroke} />
      </svg>
    );
  }
  if (id === 'p90') {
    return (
      <svg viewBox="0 0 64 24" className={className} aria-hidden="true">
        <path
          d="M10 11h14l2-3.5h11l2 3.5h12v2.2H42l-2 5.8h-5l1.5-4.8H26l-2.5 4.8h-4l2-4.8H11l-1-3.2z"
          fill={fill}
        />
        <rect x="20" y="9" width="21" height="2" rx="0.6" fill={stroke} />
      </svg>
    );
  }
  if (id === 'm9') {
    return (
      <svg viewBox="0 0 64 24" className={className} aria-hidden="true">
        <path d="M15 8h11v-1h19v2.2h-5v2.3H30l-4 9.5h-5.5l3.2-8.5H15V8z" fill={fill} />
        <rect x="26" y="7.4" width="11" height="1.6" fill={stroke} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 24" className={className} aria-hidden="true">
      <path d="M16 7h28v5H29l-3 9h-6l3-9h-7V7z" fill={fill} />
    </svg>
  );
}
