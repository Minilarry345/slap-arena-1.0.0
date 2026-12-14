import { useState } from 'react';
import { Check, Coins, CreditCard, ShieldCheck, ShoppingBag } from 'lucide-react';
import {
  COSMETIC_CATALOG,
  SLAPCOIN_PACKS,
  type CosmeticCategory,
  type CosmeticItem,
  type PlayerLoadout,
  type SlapCoinPack,
} from '../types/game';
import { SHOP_VAULT_BANNER } from './MapArtwork';

interface ShopViewProps {
  isAuthenticated: boolean;
  slapCoins: number;
  ownedItems: string[];
  loadout: PlayerLoadout;
  onRequireAuth: () => void;
  onBuyCosmetic: (item: CosmeticItem) => Promise<void>;
  onEquipCosmetic: (item: CosmeticItem) => Promise<void>;
  onBuyCoinPack: (pack: SlapCoinPack) => Promise<void>;
  onGoToChallenges?: () => void;
}

export function ShopView({
  isAuthenticated,
  slapCoins,
  ownedItems,
  loadout,
  onRequireAuth,
  onBuyCosmetic,
  onEquipCosmetic,
  onBuyCoinPack,
  onGoToChallenges,
}: ShopViewProps) {
  const [tab, setTab] = useState<CosmeticCategory | 'coins'>('suit');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [checkoutPack, setCheckoutPack] = useState<SlapCoinPack | null>(null);
  const [bannerFailed, setBannerFailed] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const items = COSMETIC_CATALOG.filter((i) => i.category === tab && i.priceSC > 0);

  const isEquipped = (item: CosmeticItem): boolean => {
    if (item.category === 'suit') return loadout.suit === item.id;
    if (item.category === 'hat') return loadout.hat === item.id;
    if (item.category === 'accessory') return loadout.accessory === item.id;
    if (item.category === 'frame') return loadout.frame === item.id;
    return false;
  };

  async function handleItemAction(item: CosmeticItem) {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setStatusMsg(null);
    setBusyId(item.id);
    try {
      if (ownedItems.includes(item.id)) {
        await onEquipCosmetic(item);
        setStatusMsg(`${item.name} equipado.`);
      } else {
        await onBuyCosmetic(item);
        setStatusMsg(`Compraste ${item.name} por ${item.priceSC} SC.`);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Error al procesar la compra.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmPack() {
    if (!checkoutPack) return;
    if (!isAuthenticated) {
      setCheckoutPack(null);
      onRequireAuth();
      return;
    }
    setBusyId(checkoutPack.id);
    try {
      await onBuyCoinPack(checkoutPack);
      const total = checkoutPack.amountSC + checkoutPack.bonusSC;
      setStatusMsg(`Recarga completada: +${total.toLocaleString('es-ES')} SlapCoins (SC) añadidos a tu cuenta.`);
      setCheckoutPack(null);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Error en la recarga.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      {/* Hero Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#131722]">
        <div className="h-48 sm:h-56 w-full relative">
          {!bannerFailed ? (
            <img
              src={SHOP_VAULT_BANNER}
              alt="Bóveda de la Tienda SlapRoyale"
              referrerPolicy="no-referrer"
              onError={() => setBannerFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-r from-amber-950/60 via-slate-900 to-slate-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D12] via-[#0B0D12]/65 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-amber-400">Armería y Tesorería</p>
              <h1 className="text-3xl font-bold text-white tracking-tight">Tienda SlapCoins</h1>
              <p className="text-sm text-slate-300 mt-1">
                Desbloquea trajes, gorros, accesorios 3D y marcos de perfil o recarga SlapCoins (SC).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {onGoToChallenges && (
                <button
                  onClick={onGoToChallenges}
                  className="px-4 py-3 rounded-xl bg-[#131722] hover:bg-slate-800 border border-white/15 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  Ganar SC en Desafíos
                </button>
              )}
              <div className="bg-[#131722] border border-amber-500/30 rounded-xl px-4 py-3 flex items-center gap-3">
                <Coins className="w-5 h-5 text-amber-400" />
                <div>
                  <div className="text-xs text-slate-400">Tu saldo</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-amber-300">
                    {slapCoins.toLocaleString('es-ES')} SC
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#131722] rounded-xl border border-white/10">
          {(
            [
              { id: 'suit', label: 'Trajes' },
              { id: 'hat', label: 'Gorros' },
              { id: 'accessory', label: 'Accesorios' },
              { id: 'frame', label: 'Marcos de Perfil' },
              { id: 'sticker', label: 'Stickers' },
              { id: 'coins', label: 'Recargar SC' },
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

        {statusMsg && (
          <div className="text-sm text-amber-300 font-medium">{statusMsg}</div>
        )}
      </div>

      {/* Coin Packs vs Cosmetics */}
      {tab === 'coins' ? (
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-bold text-white">Paquetes de SlapCoins (SC)</h2>
            <p className="text-sm text-slate-400 mt-1">
              Elige la cantidad de SlapCoins que deseas adquirir para tu cuenta.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {SLAPCOIN_PACKS.map((pack) => (
              <div
                key={pack.id}
                className="bg-[#131722] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2">
                  <div className="text-xs text-amber-400 font-medium">
                    {pack.badge ? `${pack.label} · ${pack.badge}` : pack.label}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold font-mono tabular-nums text-white">
                      {pack.amountSC.toLocaleString('es-ES')}
                    </span>
                    <span className="text-sm font-bold text-amber-400">SC</span>
                  </div>
                  {pack.bonusSC > 0 && (
                    <div className="text-xs text-emerald-400 font-medium tabular-nums">
                      +{pack.bonusSC.toLocaleString('es-ES')} SC de bonificación incluidos
                    </div>
                  )}
                </div>

                <button
                  onClick={() => (isAuthenticated ? setCheckoutPack(pack) : onRequireAuth())}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span className="tabular-nums">${pack.priceUsd.toFixed(2)} USD</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => {
            const owned = ownedItems.includes(item.id);
            const equipped = isEquipped(item);
            const canAfford = slapCoins >= item.priceSC;

            return (
              <div
                key={item.id}
                className="bg-[#131722] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-11 h-11 rounded-xl border border-white/15 shrink-0 flex items-center justify-center text-xl"
                        style={{
                          background: `linear-gradient(135deg, ${item.primaryColor}, ${item.secondaryColor})`,
                        }}
                      >
                        {item.stickerSymbol ?? null}
                      </div>
                      <div>
                        <h3 className="font-bold text-white leading-tight">{item.name}</h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {item.rarity} · <span className="tabular-nums">{item.priceSC} SC</span>
                        </p>
                      </div>
                    </div>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">{item.description}</p>
                </div>

                <button
                  disabled={
                    busyId === item.id ||
                    equipped ||
                    (owned && item.category === 'sticker') ||
                    (!owned && !canAfford)
                  }
                  onClick={() => handleItemAction(item)}
                  className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed ${
                    equipped || (owned && item.category === 'sticker')
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : owned
                        ? 'bg-slate-800 hover:bg-slate-700 text-white'
                        : canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-800/60 text-slate-500 border border-white/5'
                  }`}
                >
                  {equipped ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Equipado</span>
                    </>
                  ) : owned && item.category === 'sticker' ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>En tu colección</span>
                    </>
                  ) : owned ? (
                    <span>Equipar ahora</span>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span className="tabular-nums">
                        {canAfford ? `Comprar · ${item.priceSC} SC` : `Necesitas ${item.priceSC} SC`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Checkout Modal for SlapCoins */}
      {checkoutPack && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#131722] border border-white/15 rounded-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-amber-400 font-medium">Compra de SlapCoins</p>
                <h3 className="text-xl font-bold text-white mt-0.5">{checkoutPack.label}</h3>
              </div>
              <button
                onClick={() => setCheckoutPack(null)}
                className="text-sm text-slate-400 hover:text-white cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <div className="bg-[#0B0D12] border border-white/10 rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between text-slate-300">
                <span>Monedas base</span>
                <span className="font-mono tabular-nums font-semibold text-white">
                  {checkoutPack.amountSC.toLocaleString('es-ES')} SC
                </span>
              </div>
              {checkoutPack.bonusSC > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Bonificación</span>
                  <span className="font-mono tabular-nums font-semibold">
                    +{checkoutPack.bonusSC.toLocaleString('es-ES')} SC
                  </span>
                </div>
              )}
              <div className="border-t border-white/10 pt-2 flex justify-between text-white font-bold">
                <span>Total a pagar</span>
                <span className="font-mono tabular-nums">${checkoutPack.priceUsd.toFixed(2)} USD</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Pago simulado de tienda de juego. Se acreditará de inmediato en tu cuenta.</span>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setCheckoutPack(null)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                disabled={busyId === checkoutPack.id}
                onClick={handleConfirmPack}
                className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold cursor-pointer"
              >
                {busyId === checkoutPack.id ? 'Procesando...' : 'Confirmar compra'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
