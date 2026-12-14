import { useState } from 'react';
import { Check, Lock, Sparkles } from 'lucide-react';
import {
  COSMETIC_CATALOG,
  type CosmeticCategory,
  type CosmeticItem,
  type PlayerLoadout,
} from '../types/game';
import { CharacterPreview3D } from './CharacterPreview3D';
import { AvatarWithFrame } from './AvatarWithFrame';

interface LockerViewProps {
  username: string;
  photoData: string;
  ownedItems: string[];
  loadout: PlayerLoadout;
  onEquipItem: (item: CosmeticItem) => Promise<void>;
  onGoToShop: () => void;
}

export function LockerView({
  username,
  photoData,
  ownedItems,
  loadout,
  onEquipItem,
  onGoToShop,
}: LockerViewProps) {
  const [tab, setTab] = useState<CosmeticCategory>('suit');
  const [saving, setSaving] = useState(false);

  const items = COSMETIC_CATALOG.filter((c) => c.category === tab);

  const isEquipped = (item: CosmeticItem) => {
    if (item.category === 'suit') return loadout.suit === item.id;
    if (item.category === 'hat') return loadout.hat === item.id;
    if (item.category === 'accessory') return loadout.accessory === item.id;
    if (item.category === 'frame') return loadout.frame === item.id;
    return false;
  };

  async function handleSelect(item: CosmeticItem) {
    if (!ownedItems.includes(item.id) || item.category === 'sticker') return;
    setSaving(true);
    try {
      await onEquipItem(item);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: 3D Preview + Avatar Frame Preview */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#131722] border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-amber-400 font-medium">Vista previa 3D</p>
                <h2 className="text-xl font-bold text-white">Tu Luchador</h2>
              </div>
              <AvatarWithFrame
                username={username}
                photoData={photoData}
                frameId={loadout.frame}
                size="sm"
              />
            </div>

            <CharacterPreview3D loadout={loadout} heightClass="h-80" />

            <p className="text-xs text-slate-400 text-center">
              Arrastra sobre el personaje para rotar en 360°
            </p>
          </div>
        </div>

        {/* Right: Category Tabs & Inventory Grid */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-white">Personalización</h1>
              <p className="text-sm text-slate-400 mt-0.5">
                Combina trajes, gorros, accesorios y marcos de perfil para destacar en la arena.
              </p>
            </div>
            <button
              onClick={onGoToShop}
              className="px-4 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Ir a la Tienda</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1 p-1 bg-[#131722] rounded-xl border border-white/10 w-fit">
            {(
              [
                { id: 'suit', label: 'Trajes' },
                { id: 'hat', label: 'Gorros' },
                { id: 'accessory', label: 'Accesorios' },
                { id: 'frame', label: 'Marcos de Perfil' },
                { id: 'sticker', label: 'Stickers' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === t.id
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {items.map((item) => {
              const owned = ownedItems.includes(item.id);
              const equipped = isEquipped(item);

              return (
                <button
                  key={item.id}
                  disabled={!owned || saving || item.category === 'sticker'}
                  onClick={() => handleSelect(item)}
                  className={`text-left p-4 rounded-2xl border transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${
                    equipped || (owned && item.category === 'sticker')
                      ? 'bg-amber-500/10 border-amber-500/50'
                      : owned
                        ? 'bg-[#131722] border-white/10 hover:border-white/25'
                        : 'bg-[#131722]/50 border-white/5 opacity-70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl border border-white/15 shrink-0 flex items-center justify-center text-lg"
                      style={{
                        background: `linear-gradient(135deg, ${item.primaryColor}, ${item.secondaryColor})`,
                      }}
                    >
                      {item.stickerSymbol ?? null}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{item.name}</div>
                      <div className="text-xs text-slate-400">
                        {item.rarity} ·{' '}
                        {owned
                          ? item.category === 'sticker'
                            ? 'Listo en partidas'
                            : 'Desbloqueado'
                          : `${item.priceSC} SC en Tienda`}
                      </div>
                    </div>
                  </div>

                  {equipped || (owned && item.category === 'sticker') ? (
                    <Check className="w-5 h-5 text-amber-400 shrink-0" />
                  ) : !owned ? (
                    <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
