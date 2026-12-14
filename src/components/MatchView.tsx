import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Flame,
  Home,
  Play,
  Shield,
  Smile,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  COSMETIC_CATALOG,
  MAP_CONFIGS,
  type MatchStateSnapshot,
  type PlayerInputState,
} from '../types/game';
import { Arena3DCanvas } from './Arena3DCanvas';
import { AvatarWithFrame } from './AvatarWithFrame';
import { soundEngine } from '../engine/soundEffects';

interface MatchViewProps {
  snapshot: MatchStateSnapshot;
  snapshotRef: React.MutableRefObject<MatchStateSnapshot | null>;
  localPlayerId: string;
  isHost: boolean;
  lastRewardSC: number | null;
  currentWinStreak: number;
  ownedItems: string[];
  onSendInput: (input: PlayerInputState) => void;
  onSendSticker: (stickerId: string) => void;
  onStartMatch: () => void;
  onSwitchTeam: () => void;
  onLeaveMatch: () => void;
}

function formatTimer(seconds: number): string {
  if (seconds < 0) return '∞';
  const s = Math.ceil(seconds);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function MatchView({
  snapshot,
  snapshotRef,
  localPlayerId,
  isHost,
  lastRewardSC,
  currentWinStreak,
  ownedItems,
  onSendInput,
  onSendSticker,
  onStartMatch,
  onSwitchTeam,
  onLeaveMatch,
}: MatchViewProps) {
  const [spectating, setSpectating] = useState(false);
  const [spectateIndex, setSpectateIndex] = useState(0);
  const [muted, setMuted] = useState(soundEngine.muted);
  const [copiedCode, setCopiedCode] = useState(false);
  const [stickersOpen, setStickersOpen] = useState(false);
  const [stickerCooldown, setStickerCooldown] = useState(false);

  const ownedStickers = COSMETIC_CATALOG.filter(
    (c) => c.category === 'sticker' && (c.priceSC === 0 || ownedItems.includes(c.id))
  );

  function triggerSticker(stickerId: string) {
    if (stickerCooldown) return;
    onSendSticker(stickerId);
    setStickersOpen(false);
    setStickerCooldown(true);
    setTimeout(() => setStickerCooldown(false), 1800);
  }

  const localActor = snapshot.actors.find((a) => a.id === localPlayerId);
  const aliveActors = snapshot.actors.filter((a) => a.alive);
  const spectateTarget =
    spectating && aliveActors.length > 0
      ? aliveActors[spectateIndex % aliveActors.length]
      : null;

  useEffect(() => {
    if (snapshot.status === 'playing' && localActor?.alive) {
      setSpectating(false);
    }
  }, [snapshot.status, localActor?.alive]);

  function toggleMute() {
    soundEngine.muted = !soundEngine.muted;
    setMuted(soundEngine.muted);
  }

  function copyRoomCode() {
    navigator.clipboard.writeText(snapshot.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1600);
  }

  // 1. Waiting Room
  if (snapshot.status === 'waiting') {
    const mapCfg = MAP_CONFIGS[snapshot.mapId];
    return (
      <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
        <div className="bg-[#131722] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-amber-400">
                Sala de Espera · {mapCfg.name} · {snapshot.mode}
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
                Código: <span className="font-mono text-amber-400">{snapshot.code}</span>
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Comparte este código para que otros jugadores o amigos entren antes de empezar.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={copyRoomCode}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>{copiedCode ? 'Copiado' : 'Copiar código'}</span>
              </button>
              <button
                onClick={onLeaveMatch}
                className="px-4 py-2 rounded-xl border border-white/15 hover:border-white/30 text-slate-300 text-sm font-medium cursor-pointer"
              >
                Salir
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {snapshot.lobbyPlayers.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-xl bg-[#0B0D12] border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AvatarWithFrame
                    username={p.username}
                    photoData={p.photoData}
                    frameId={p.loadout.frame}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-white text-sm truncate">
                      {p.username} {p.id === localPlayerId ? '(Tú)' : ''}
                    </div>
                    <div className="text-xs text-slate-400 font-mono tabular-nums">
                      {p.playerCode} · Racha {p.winStreak}
                    </div>
                  </div>
                </div>
                {snapshot.mode === 'equipos' && (
                  <span
                    className={`text-xs font-bold ${
                      p.team === 'red' ? 'text-red-400' : 'text-sky-400'
                    }`}
                  >
                    {p.team === 'red' ? 'Equipo Rojo' : 'Equipo Azul'}
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10">
            <div className="flex items-center gap-3">
              {snapshot.mode === 'equipos' && (
                <button
                  onClick={onSwitchTeam}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Cambiar de Equipo
                </button>
              )}
              <span className="text-xs text-slate-400">
                Los espacios restantes se rellenarán automáticamente al iniciar si activaste Bots IA.
              </span>
            </div>

            {isHost ? (
              <button
                onClick={onStartMatch}
                className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Comenzar Partida</span>
              </button>
            ) : (
              <span className="text-sm text-amber-300 font-medium">
                Esperando al anfitrión...
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 2. Active 3D Match & Finished Overlay
  const mapCfg = MAP_CONFIGS[snapshot.mapId];
  const isEliminated = snapshot.status === 'playing' && localActor && !localActor.alive && snapshot.mode !== 'practica';
  const redAlive = aliveActors.filter((a) => a.team === 'red').length;
  const blueAlive = aliveActors.filter((a) => a.team === 'blue').length;
  const didLocalWin =
    snapshot.winnerIds.includes(localPlayerId) ||
    (snapshot.mode === 'equipos' && localActor && localActor.team === snapshot.winnerTeam);

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        onLeaveMatch();
      }}
      className="fixed inset-0 z-40 bg-[#0B0D12] overflow-hidden"
    >
      <Arena3DCanvas
        mapId={snapshot.mapId}
        localPlayerId={localPlayerId}
        snapshotRef={snapshotRef}
        spectateTargetId={spectateTarget?.id || null}
        onSendInput={onSendInput}
        onRightClickLeave={onLeaveMatch}
      />

      {/* Top HUD Bar (Solid dark surface without backdrop-blur over WebGL) */}
      <div className="absolute top-4 inset-x-4 flex items-center justify-between gap-4 pointer-events-none">
        <div className="pointer-events-auto bg-[#0B0D12]/90 border border-white/15 rounded-xl px-4 py-2.5 flex items-center gap-4">
          <div>
            <div className="text-[11px] text-slate-400">{mapCfg.name}</div>
            <div className="text-sm font-bold text-white capitalize">{snapshot.mode}</div>
          </div>
          <div className="h-7 w-px bg-white/15" />
          <div className="text-center">
            <div className="text-[11px] text-slate-400">Tiempo</div>
            <div className="text-lg font-bold font-mono tabular-nums text-amber-400">
              {formatTimer(snapshot.timeRemaining)}
            </div>
          </div>
          <div className="h-7 w-px bg-white/15" />
          {snapshot.mode === 'equipos' ? (
            <div className="flex items-center gap-3 text-sm font-mono tabular-nums font-bold">
              <span className="text-red-400">Rojo {redAlive}</span>
              <span className="text-slate-500">vs</span>
              <span className="text-sky-400">Azul {blueAlive}</span>
            </div>
          ) : (
            <div>
              <div className="text-[11px] text-slate-400">Vivos</div>
              <div className="text-sm font-bold font-mono tabular-nums text-white">
                {aliveActors.length} / {snapshot.actors.length}
              </div>
            </div>
          )}
        </div>

        <div className="pointer-events-auto bg-[#0B0D12]/90 border border-white/15 rounded-xl px-4 py-2.5 flex items-center gap-4">
          <div className="text-right">
            <div className="text-[11px] text-slate-400">Tus KOs</div>
            <div className="text-sm font-bold font-mono tabular-nums text-amber-300">
              {localActor?.knockouts ?? 0}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-slate-400">Racha</div>
            <div className="text-sm font-bold font-mono tabular-nums text-white flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>{currentWinStreak}</span>
            </div>
          </div>
          <button
            onClick={toggleMute}
            title={muted ? 'Activar audio' : 'Silenciar'}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onLeaveMatch}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-red-600 text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            Salir al menú
          </button>
        </div>
      </div>

      {/* Bottom Action & Controls Dock (Visible when alive or in practice) */}
      {snapshot.status === 'playing' && localActor?.alive && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2.5">
          {stickersOpen && (
            <div className="bg-[#0B0D12]/95 border border-white/15 rounded-2xl p-3 shadow-2xl w-max max-w-[92vw]">
              <div className="flex items-center justify-between gap-4 mb-2 px-1">
                <span className="text-[11px] font-bold text-amber-400">
                  Tus Stickers (aparecen sobre tu cabeza)
                </span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setStickersOpen(false)}
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {ownedStickers.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    disabled={stickerCooldown}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => triggerSticker(st.id)}
                    className="px-3 py-2 rounded-xl border border-white/15 hover:border-amber-400 bg-[#131722] flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <span className="text-lg leading-none">{st.stickerSymbol}</span>
                    <span className="text-xs font-bold text-white">{st.stickerLabel}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="bg-[#0B0D12]/90 border border-white/15 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <div className="hidden md:block text-xs text-slate-300">
              <span className="font-mono font-bold text-white">WASD</span> Mover ·{' '}
              <span className="font-mono font-bold text-white">Espacio</span> Saltar ·{' '}
              <span className="font-mono font-bold text-white">Clic Der.</span> Salir
            </div>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onSendInput({ slap: true })}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                localActor.slapCooldown > 0
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-amber-500 text-slate-950'
              }`}
            >
              <Swords className="w-4 h-4" />
              <span className="font-mono tabular-nums">
                [Clic Izq.] Bofetear {localActor.slapCooldown > 0 ? `${localActor.slapCooldown.toFixed(1)}s` : ''}
              </span>
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onSendInput({ dodge: true })}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                localActor.dodgeCooldown > 0
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-sky-500 text-slate-950'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span className="font-mono tabular-nums">
                [Q] Esquivar {localActor.dodgeCooldown > 0 ? `${localActor.dodgeCooldown.toFixed(1)}s` : ''}
              </span>
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setStickersOpen((v) => !v)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                stickersOpen
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 hover:bg-slate-700 text-white'
              }`}
            >
              <Smile className="w-4 h-4" />
              <span>Stickers</span>
            </button>
          </div>
        </div>
      )}

      {/* Elimination Prompt: Spectate or Return to Menu */}
      {isEliminated && !spectating && (
        <div className="absolute inset-0 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#131722] border border-white/15 rounded-2xl max-w-md w-full p-7 text-center space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-red-400">Eliminado</p>
              <h2 className="text-2xl font-bold text-white">Has caído fuera de la plataforma</h2>
              <p className="text-sm text-slate-300">
                Expulsiones conseguidas: <span className="font-mono font-bold text-amber-300">{localActor?.knockouts ?? 0}</span>. Puedes observar al resto de jugadores o volver al menú principal.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              {aliveActors.length > 0 && (
                <button
                  onClick={() => {
                    setSpectateIndex(0);
                    setSpectating(true);
                  }}
                  className="flex-1 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  <span>Espectar a otros</span>
                </button>
              )}
              <button
                onClick={onLeaveMatch}
                className="flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Volver al menú</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Spectator Switcher Dock */}
      {isEliminated && spectating && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 bg-[#0B0D12]/92 border border-white/15 rounded-2xl px-4 py-2.5 flex items-center gap-3">
          <button
            onClick={() =>
              setSpectateIndex((i) => (i - 1 + Math.max(1, aliveActors.length)) % Math.max(1, aliveActors.length))
            }
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="px-2 text-center min-w-44">
            <div className="text-[11px] text-amber-400 font-medium">Modo Espectador</div>
            <div className="text-sm font-bold text-white truncate">
              {spectateTarget ? spectateTarget.username : 'Vista general'}
            </div>
          </div>
          <button
            onClick={() => setSpectateIndex((i) => (i + 1) % Math.max(1, aliveActors.length))}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <div className="h-6 w-px bg-white/15" />
          <button
            onClick={onLeaveMatch}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-red-600 text-white text-xs font-semibold cursor-pointer"
          >
            Volver al menú
          </button>
        </div>
      )}

      {/* Match Finished Overlay */}
      {snapshot.status === 'finished' && (
        <div className="absolute inset-0 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#131722] border border-white/15 rounded-2xl max-w-lg w-full p-7 space-y-6">
            <div className="text-center space-y-1.5">
              <p
                className={`text-xs font-bold ${
                  didLocalWin ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {didLocalWin ? 'Victoria en la Arena' : 'Partida Finalizada'}
              </p>
              <h2 className="text-3xl font-bold text-white">
                {didLocalWin ? '¡Has Ganado!' : 'Fin del Combate'}
              </h2>
              <p className="text-sm text-slate-300">{snapshot.finishReason}</p>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-[#0B0D12] border border-white/10">
                <div className="text-xs text-slate-400">Expulsiones</div>
                <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
                  {localActor?.knockouts ?? 0}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#0B0D12] border border-white/10">
                <div className="text-xs text-slate-400">Racha Actual</div>
                <div className="text-xl font-bold font-mono tabular-nums text-amber-400 mt-0.5">
                  {currentWinStreak}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#0B0D12] border border-white/10">
                <div className="text-xs text-slate-400">Recompensa</div>
                <div className="text-xl font-bold font-mono tabular-nums text-emerald-400 mt-0.5">
                  +{lastRewardSC ?? 0} SC
                </div>
              </div>
            </div>

            <div className="space-y-2 max-h-44 overflow-y-auto">
              {[...snapshot.actors]
                .sort((a, b) => Number(b.alive) - Number(a.alive) || b.knockouts - a.knockouts)
                .map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-[#0B0D12] border border-white/5"
                  >
                    <span className="font-semibold text-white">
                      {a.username} {a.id === localPlayerId ? '(Tú)' : ''}
                    </span>
                    <span className="font-mono tabular-nums text-slate-300">
                      {a.alive ? 'En pie' : 'Eliminado'} · {a.knockouts} KO
                    </span>
                  </div>
                ))}
            </div>

            <button
              onClick={onLeaveMatch}
              className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Volver al Menú Principal
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
