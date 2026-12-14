import { COSMETIC_CATALOG } from '../types/game';

interface AvatarWithFrameProps {
  username: string;
  photoData?: string;
  frameId?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function AvatarWithFrame({
  username,
  photoData,
  frameId = 'frame_none',
  size = 'md',
}: AvatarWithFrameProps) {
  const frameItem = COSMETIC_CATALOG.find((c) => c.id === frameId);
  const primary = frameItem?.primaryColor || '#475569';
  const secondary = frameItem?.secondaryColor || '#1E293B';

  const dimClass =
    size === 'sm' ? 'w-10 h-10 text-sm' : size === 'lg' ? 'w-20 h-20 text-2xl' : 'w-12 h-12 text-base';
  const padClass = size === 'lg' ? 'p-[3px]' : 'p-[2px]';

  const initials = (username || 'J')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div
      className={`relative rounded-full shrink-0 ${dimClass} ${padClass}`}
      style={{
        background: `linear-gradient(135deg, ${primary}, ${secondary})`,
      }}
    >
      <div className="w-full h-full rounded-full overflow-hidden bg-slate-900 flex items-center justify-center font-display font-bold text-slate-100">
        {photoData ? (
          <img
            src={photoData}
            alt={username}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initials || 'SR'}</span>
        )}
      </div>
    </div>
  );
}
