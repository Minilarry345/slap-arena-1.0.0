import { useState } from 'react';
import { Flame, Play, Plus, RefreshCw, Users } from 'lucide-react';
import {
  MAP_CONFIGS,
  type GameMode,
  type MapId,
  type PlayerLoadout,
  type RoomSummary,
} from '../types/game';
import { MAP_ARTWORK } from './MapArtwork';
import { CharacterPreview3D } from './CharacterPreview3D';
import { AvatarWithFrame } from './AvatarWithFrame';

interface LobbyViewProps {
  username: string;
  playerCode: string;
  photoData: string;
  loadout: PlayerLoadout;
  winStreak: number;
  bestStreak: number;
  slapCoins: number;
  rooms: RoomSummary[];
  roomError: string | null;
  onRefreshRooms: () => void;
  onCreateRoom: (config: {
    name: string;
    mapId: MapId;
    mode: GameMode;
    maxPlayers: number;
    fillWithBots: boolean;
    autoStart: boolean;
  }) => void;
  onJoinRoom: (roomIdOrCode: string) => void;
  onGoToPractice: () => void;
}

export function LobbyView({
  username,
  playerCode,
  photoData,
  loadout,
  winStreak,
  bestStreak,
  slapCoins,
  rooms,
  roomError,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onGoToPractice,
}: LobbyViewProps) {
  const [roomName, setRoomName] = useState('Arena Principal');
  const [mapId, setMapId] = useState<MapId>('volcan');
  const [mode, setMode] = useState<GameMode>('competitivo');
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [fillWithBots, setFillWithBots] = useState(true);
  const [joinCode, setJoinCode] = useState('');

  const maps = Object.values(MAP_CONFIGS);

  function handleCreate(autoStart: boolean) {
    onCreateRoom({
      name: roomName.trim() || 'Arena SlapRoyale',
      mapId,
      mode,
      maxPlayers,
      fillWithBots,
      autoStart,
    });
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-10">
      {/* Main 2-Column Hero: Create Match + Fighter Card / Open Rooms */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Match Creator */}
        <div className="lg:col-span-7 bg-[#131722] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-amber-400">
              Combate 3D con físicas · 4 a 8 jugadores
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
              Expulsa a tus rivales fuera de la plataforma
            </h1>
            <p className="text-sm text-slate-300 max-w-xl">
              Haz <span className="font-mono text-amber-300 font-semibold">Clic Izquierdo</span> para abofetear y pulsa{' '}
              <span className="font-mono text-amber-300 font-semibold">Q</span> para esquivar. Mantente sobre la arena durante 3 minutos o sobrevive hasta el final para extender tu racha de victorias.
            </p>
          </div>

          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Nombre de la partida
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Jugadores (<span className="tabular-nums font-mono text-amber-300">{maxPlayers}</span> en arena)
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {[4, 5, 6, 7, 8].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setMaxPlayers(n)}
                      className={`py-2.5 rounded-xl text-sm font-mono font-bold tabular-nums border transition-colors cursor-pointer ${
                        maxPlayers === n
                          ? 'bg-amber-500 text-slate-950 border-amber-500'
                          : 'bg-[#0B0D12] text-slate-300 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Game Modes */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-400">Modo de juego</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { id: 'competitivo', title: 'Competitivo', desc: '3:00 min · Todos contra todos' },
                    { id: 'equipos', title: 'Por Equipos', desc: '3:00 min · Rojo vs Azul' },
                    { id: 'infinito', title: 'Tiempo Infinito', desc: 'Sin reloj · Último en pie' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      mode === m.id
                        ? 'bg-amber-500/15 border-amber-500 text-white'
                        : 'bg-[#0B0D12] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="font-bold text-sm">{m.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{m.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <label className="inline-flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={fillWithBots}
                  onChange={(e) => setFillWithBots(e.target.checked)}
                  className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                />
                <span>Completar huecos vacíos con Bots IA</span>
              </label>

              <div className="text-xs text-slate-400">
                Mapa elegido: <span className="text-white font-semibold">{MAP_CONFIGS[mapId].name}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => handleCreate(true)}
              className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Jugar Ahora</span>
            </button>
            <button
              onClick={() => handleCreate(false)}
              className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Crear Sala de Espera</span>
            </button>
            <button
              onClick={onGoToPractice}
              className="px-4 py-3 rounded-xl border border-white/15 hover:border-white/30 text-slate-200 font-medium text-sm transition-colors cursor-pointer"
            >
              Práctica contra IA
            </button>
          </div>
        </div>

        {/* Right: Player 3D Card & Stats */}
        <div className="lg:col-span-5 bg-[#131722] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <AvatarWithFrame
                username={username}
                photoData={photoData}
                frameId={loadout.frame}
                size="md"
              />
              <div className="min-w-0">
                <div className="font-bold text-white truncate">{username}</div>
                <div className="text-xs font-mono text-slate-400 tabular-nums">
                  {playerCode} · {slapCoins.toLocaleString('es-ES')} SC
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-xs text-slate-400">Racha</div>
              <div className="text-lg font-bold font-mono tabular-nums text-amber-400 flex items-center justify-end gap-1">
                <Flame className="w-4 h-4" />
                <span>{winStreak}</span>
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">Máx: {bestStreak}</div>
            </div>
          </div>

          <CharacterPreview3D loadout={loadout} heightClass="h-64" />

          {/* Join by Code */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (joinCode.trim()) onJoinRoom(joinCode.trim());
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              placeholder="Código de sala (ej. K7M2P)"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-white/10 text-sm font-mono uppercase text-white focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold cursor-pointer shrink-0"
            >
              Unirse
            </button>
          </form>
          {roomError && <p className="text-xs text-red-400">{roomError}</p>}
        </div>
      </div>

      {/* 4 Maps Selector Grid */}
      <div className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white">Mapas de la Arena</h2>
            <p className="text-sm text-slate-400">
              Cada plataforma ofrece físicas, obstáculos y peligros distintos.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {maps.map((m) => {
            const selected = mapId === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setMapId(m.id)}
                className={`text-left rounded-2xl overflow-hidden border transition-colors bg-[#131722] cursor-pointer ${
                  selected ? 'border-amber-500' : 'border-white/10 hover:border-white/25'
                }`}
              >
                <div className="h-36 w-full relative bg-slate-900">
                  <img
                    src={MAP_ARTWORK[m.id]}
                    alt={m.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#131722] via-transparent to-transparent" />
                </div>
                <div className="p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-white">{m.name}</h3>
                    {selected && (
                      <span className="text-xs font-semibold text-amber-400">Seleccionado</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-2">{m.subtitle}</p>
                  <p className="text-xs text-slate-300 pt-1">{m.hazardLabel}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Multiplayer Rooms Browser */}
      <div className="bg-[#131722] border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white">Salas Multijugador Abiertas</h2>
          </div>
          <button
            onClick={onRefreshRooms}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Actualizar</span>
          </button>
        </div>

        {rooms.length === 0 ? (
          <p className="text-sm text-slate-400 py-4">
            No hay salas en espera en este momento. Crea una sala arriba o pulsa Jugar Ahora para iniciar una partida con bots o invitar amigos con tu código.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((r) => (
              <div
                key={r.id}
                className="p-4 rounded-xl bg-[#0B0D12] border border-white/10 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white truncate">{r.name}</span>
                    <span className="font-mono text-xs text-amber-400">{r.code}</span>
                  </div>
                  <div className="text-xs text-slate-400">
                    {MAP_CONFIGS[r.mapId].name} · {r.mode} · Anfitrión: {r.hostName}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-mono tabular-nums text-slate-300">
                    {r.playerCount}/{r.maxPlayers} jugadores
                  </span>
                  <button
                    disabled={r.status !== 'waiting'}
                    onClick={() => onJoinRoom(r.id)}
                    className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs cursor-pointer"
                  >
                    {r.status === 'waiting' ? 'Entrar' : 'En juego'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
