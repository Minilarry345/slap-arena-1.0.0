import { CheckCircle2, Coins, Flame, ShoppingBag, Target, Trophy } from 'lucide-react';
import {
  CHALLENGE_CATALOG,
  COSMETIC_CATALOG,
  type ChallengeDefinition,
  type ChallengeMetric,
} from '../types/game';
import type { MatchLogEntry, PublicProfileData } from '../services/firebase';

interface ChallengesViewProps {
  isAuthenticated: boolean;
  slapCoins: number;
  profile: PublicProfileData | null;
  matchLogs: MatchLogEntry[];
  ownedItems: string[];
  claimedChallengeIds: string[];
  claimingId: string | null;
  onRequireAuth: () => void;
  onClaimChallenge: (challenge: ChallengeDefinition) => Promise<void>;
  onGoToShop: () => void;
}

export function computeChallengeProgress(
  metric: ChallengeMetric,
  profile: PublicProfileData | null,
  matchLogs: MatchLogEntry[],
  ownedItems: string[]
): number {
  const freeIds = new Set(
    COSMETIC_CATALOG.filter((c) => c.priceSC === 0).map((c) => c.id)
  );
  switch (metric) {
    case 'total_knockouts':
      return profile?.totalKnockouts ?? 0;
    case 'total_wins':
      return profile?.totalWins ?? 0;
    case 'best_streak':
      return profile?.bestStreak ?? 0;
    case 'unique_maps': {
      const maps = new Set(matchLogs.map((m) => m.mapId));
      return maps.size;
    }
    case 'practice_matches':
      return matchLogs.filter((m) => m.mode === 'practica').length;
    case 'owned_shop_items':
      return ownedItems.filter((id) => !freeIds.has(id)).length;
  }
}

export function ChallengesView({
  isAuthenticated,
  slapCoins,
  profile,
  matchLogs,
  ownedItems,
  claimedChallengeIds,
  claimingId,
  onRequireAuth,
  onClaimChallenge,
  onGoToShop,
}: ChallengesViewProps) {
  const totalEarnedSC = CHALLENGE_CATALOG.filter((c) =>
    claimedChallengeIds.includes(c.id)
  ).reduce((sum, c) => sum + c.rewardSC, 0);

  const readyCount = CHALLENGE_CATALOG.filter((c) => {
    const progress = computeChallengeProgress(c.metric, profile, matchLogs, ownedItems);
    return progress >= c.target && !claimedChallengeIds.includes(c.id);
  }).length;

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-[#131722] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-400">
            <Target className="w-4 h-4" />
            <span>Misiones de Arena · Recompensas en SlapCoins</span>
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Desafíos SlapCoins</h1>
          <p className="text-sm text-slate-300 max-w-2xl">
            Completa objetivos en combate, práctica y colección para reclamar SlapCoins (SC) gratis y gastarlos en trajes, gorros, accesorios, marcos y stickers en la tienda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="bg-[#0B0D12] border border-amber-500/30 rounded-xl px-4 py-3 flex items-center gap-3">
            <Coins className="w-5 h-5 text-amber-400" />
            <div>
              <div className="text-[11px] text-slate-400">Tu saldo</div>
              <div className="text-lg font-bold font-mono tabular-nums text-amber-300">
                {slapCoins.toLocaleString('es-ES')} SC
              </div>
            </div>
          </div>

          <button
            onClick={onGoToShop}
            className="px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Ir a la Tienda</span>
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#131722] border border-white/10 rounded-2xl p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Desafíos completados</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white">
              {claimedChallengeIds.length} / {CHALLENGE_CATALOG.length}
            </div>
          </div>
        </div>

        <div className="bg-[#131722] border border-white/10 rounded-2xl p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400">SC ganados en desafíos</div>
            <div className="text-xl font-bold font-mono tabular-nums text-emerald-300">
              +{totalEarnedSC.toLocaleString('es-ES')} SC
            </div>
          </div>
        </div>

        <div className="bg-[#131722] border border-white/10 rounded-2xl p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-sky-500/15 text-sky-400">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Listos para reclamar</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white">{readyCount}</div>
          </div>
        </div>
      </div>

      {!isAuthenticated && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-amber-100">
            Inicia sesión para guardar tu progreso en las partidas y reclamar tus SlapCoins (SC).
          </p>
          <button
            onClick={onRequireAuth}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shrink-0 cursor-pointer"
          >
            Iniciar Sesión
          </button>
        </div>
      )}

      {/* Challenge Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {CHALLENGE_CATALOG.map((challenge) => {
          const rawProgress = computeChallengeProgress(
            challenge.metric,
            profile,
            matchLogs,
            ownedItems
          );
          const cappedProgress = Math.min(challenge.target, rawProgress);
          const pct = Math.round((cappedProgress / challenge.target) * 100);
          const claimed = claimedChallengeIds.includes(challenge.id);
          const completed = rawProgress >= challenge.target;

          return (
            <div
              key={challenge.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                claimed
                  ? 'bg-[#131722]/70 border-emerald-500/25'
                  : completed
                    ? 'bg-[#131722] border-amber-500/50'
                    : 'bg-[#131722] border-white/10'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-semibold text-amber-400">
                      {challenge.badgeLabel}
                    </span>
                    <h3 className="text-lg font-bold text-white mt-0.5">{challenge.title}</h3>
                  </div>

                  <div className="px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-amber-500/30 text-amber-300 font-mono font-bold text-xs tabular-nums shrink-0">
                    +{challenge.rewardSC} SC
                  </div>
                </div>

                <p className="text-sm text-slate-300">{challenge.description}</p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Progreso</span>
                    <span className="font-mono font-semibold tabular-nums text-white">
                      {cappedProgress} / {challenge.target}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#0B0D12] overflow-hidden border border-white/5">
                    <div
                      className={`h-full rounded-full transition-all ${
                        claimed
                          ? 'bg-emerald-500'
                          : completed
                            ? 'bg-amber-400'
                            : 'bg-sky-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={claimed || !completed || claimingId === challenge.id}
                onClick={() => (isAuthenticated ? onClaimChallenge(challenge) : onRequireAuth())}
                className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                  claimed
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : completed
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      : 'bg-slate-800/70 text-slate-400 border border-white/5'
                }`}
              >
                {claimed ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Recompensa Reclamada</span>
                  </>
                ) : completed ? (
                  <>
                    <Coins className="w-4 h-4" />
                    <span>
                      {claimingId === challenge.id
                        ? 'Reclamando...'
                        : `Reclamar +${challenge.rewardSC} SC`}
                    </span>
                  </>
                ) : (
                  <span>En progreso ({pct}%)</span>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
