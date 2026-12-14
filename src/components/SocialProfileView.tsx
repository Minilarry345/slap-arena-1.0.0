import { useEffect, useState } from 'react';
import { Copy, Flame, LogIn, LogOut, Search, Trophy, Upload, UserCheck, UserPlus, UserX } from 'lucide-react';
import {
  addFriend,
  compressAvatarFile,
  loadFriends,
  loadMatchLogs,
  loadTopStreakPlayers,
  removeFriend,
  searchPlayersByQuery,
  type MatchLogEntry,
  type PublicProfileData,
} from '../services/firebase';
import { AvatarWithFrame } from './AvatarWithFrame';

interface SocialProfileViewProps {
  isAuthenticated: boolean;
  profile: PublicProfileData | null;
  slapCoins: number;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (username: string, photoData: string) => Promise<void>;
}

export function SocialProfileView({
  isAuthenticated,
  profile,
  slapCoins,
  onSignIn,
  onSignOut,
  onSaveProfile,
}: SocialProfileViewProps) {
  const [usernameInput, setUsernameInput] = useState(profile?.username || '');
  const [photoPreview, setPhotoPreview] = useState(profile?.photoData || '');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<PublicProfileData[]>([]);
  const [searching, setSearching] = useState(false);
  const [friends, setFriends] = useState<PublicProfileData[]>([]);
  const [leaderboard, setLeaderboard] = useState<PublicProfileData[]>([]);
  const [matchLogs, setMatchLogs] = useState<MatchLogEntry[]>([]);

  useEffect(() => {
    if (profile) {
      setUsernameInput(profile.username);
      setPhotoPreview(profile.photoData);
    }
  }, [profile?.uid, profile?.username, profile?.photoData]);

  useEffect(() => {
    if (!isAuthenticated || !profile) return;
    loadFriends(profile.uid).then(setFriends).catch(() => {});
    loadTopStreakPlayers().then(setLeaderboard).catch(() => {});
    loadMatchLogs(profile.uid).then(setMatchLogs).catch(() => {});
  }, [isAuthenticated, profile?.uid]);

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressAvatarFile(file);
      setPhotoPreview(compressed);
      setSaveMessage('Foto lista. Pulsa Guardar perfil para aplicarla.');
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    }
  }

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      await onSaveProfile(usernameInput, photoPreview);
      setSaveMessage('Perfil actualizado correctamente.');
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Error al guardar el perfil.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!isAuthenticated || !searchTerm.trim()) return;
    setSearching(true);
    try {
      const res = await searchPlayersByQuery(searchTerm);
      setSearchResults(res);
    } finally {
      setSearching(false);
    }
  }

  async function handleAddFriend(target: PublicProfileData) {
    if (!profile) return;
    await addFriend(profile.uid, target);
    const updated = await loadFriends(profile.uid);
    setFriends(updated);
  }

  async function handleRemoveFriend(friendUid: string) {
    if (!profile) return;
    await removeFriend(profile.uid, friendUid);
    setFriends((prev) => prev.filter((f) => f.uid !== friendUid));
  }

  function handleCopyId() {
    if (!profile) return;
    navigator.clipboard.writeText(profile.playerCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (!isAuthenticated || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="bg-[#131722] border border-white/10 rounded-2xl p-8 text-center space-y-5">
          <h1 className="text-3xl font-bold text-white">Cuenta, Amigos y Racha</h1>
          <p className="text-slate-300 max-w-lg mx-auto">
            Crea o inicia sesión en tu cuenta para guardar tus SlapCoins, importar tu foto de perfil,
            competir por la racha de victorias y buscar amigos por ID o nombre de usuario.
          </p>
          <button
            onClick={onSignIn}
            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Iniciar sesión con Google</span>
          </button>
        </div>
      </div>
    );
  }

  const friendIds = new Set(friends.map((f) => f.uid));

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      {/* Top Grid: Account Profile & Win Streak Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Account & Avatar Form */}
        <form
          onSubmit={handleProfileSubmit}
          className="lg:col-span-6 bg-[#131722] border border-white/10 rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <AvatarWithFrame
                username={usernameInput || profile.username}
                photoData={photoPreview}
                frameId={profile.equippedFrame}
                size="lg"
              />
              <div>
                <h2 className="text-xl font-bold text-white">{profile.username}</h2>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs font-mono text-amber-300 tabular-nums">
                    ID: {profile.playerCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copied ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cerrar sesión</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Nombre de usuario
              </label>
              <input
                type="text"
                minLength={2}
                maxLength={24}
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Foto de perfil
              </label>
              <label className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-white/10 hover:border-amber-500/50 text-sm text-slate-200 flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-amber-400" />
                <span>Importar foto</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="text-xs text-amber-300">{saveMessage || 'Los cambios son visibles para tus amigos.'}</span>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer shrink-0"
            >
              {saving ? 'Guardando...' : 'Guardar perfil'}
            </button>
          </div>
        </form>

        {/* Win Streak & Career Metrics */}
        <div className="lg:col-span-6 bg-[#131722] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div>
            <p className="text-xs font-medium text-amber-400">Progreso competitivo</p>
            <h2 className="text-xl font-bold text-white mt-0.5">Racha de Victorias y Estadísticas</h2>
            <p className="text-xs text-slate-400 mt-1">
              Tu racha aumenta con cada victoria y se reinicia a 0 si caes derrotado en una partida.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#0B0D12] border border-white/10 rounded-xl p-3.5">
              <div className="text-xs text-slate-400">Racha Actual</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-amber-400 mt-1 flex items-center gap-1.5">
                <Flame className="w-5 h-5" />
                <span>{profile.winStreak}</span>
              </div>
            </div>
            <div className="bg-[#0B0D12] border border-white/10 rounded-xl p-3.5">
              <div className="text-xs text-slate-400">Mejor Racha</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-white mt-1">
                {profile.bestStreak}
              </div>
            </div>
            <div className="bg-[#0B0D12] border border-white/10 rounded-xl p-3.5">
              <div className="text-xs text-slate-400">Victorias</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
                {profile.totalWins}
              </div>
            </div>
            <div className="bg-[#0B0D12] border border-white/10 rounded-xl p-3.5">
              <div className="text-xs text-slate-400">Expulsiones</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-sky-400 mt-1">
                {profile.totalKnockouts}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-3">
            <span>SlapCoins disponibles</span>
            <span className="font-mono tabular-nums text-amber-300 font-bold text-sm">
              {slapCoins.toLocaleString('es-ES')} SC
            </span>
          </div>
        </div>
      </div>

      {/* Friend Search + Friend List + Top Streaks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Search Friends */}
        <div className="lg:col-span-7 bg-[#131722] border border-white/10 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-white">Buscar Amigos</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Encuentra jugadores por su ID único (ej. SR-AB1234) o por nombre de usuario.
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por ID o nombre de usuario..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0B0D12] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer shrink-0"
            >
              {searching ? 'Buscando...' : 'Buscar'}
            </button>
          </form>

          {searchResults.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-400">Resultados</div>
              {searchResults.map((res) => {
                const isSelf = res.uid === profile.uid;
                const alreadyFriend = friendIds.has(res.uid);
                return (
                  <div
                    key={res.uid}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0D12] border border-white/10"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarWithFrame
                        username={res.username}
                        photoData={res.photoData}
                        frameId={res.equippedFrame}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-white text-sm truncate">{res.username}</div>
                        <div className="text-xs text-slate-400 font-mono tabular-nums">
                          {res.playerCode} · Racha {res.winStreak}
                        </div>
                      </div>
                    </div>

                    {isSelf ? (
                      <span className="text-xs text-slate-500">Tú</span>
                    ) : alreadyFriend ? (
                      <span className="text-xs text-emerald-400 inline-flex items-center gap-1">
                        <UserCheck className="w-4 h-4" />
                        <span>Amigo</span>
                      </span>
                    ) : (
                      <button
                        onClick={() => handleAddFriend(res)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Agregar</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-3 pt-2 border-t border-white/10">
            <div className="text-sm font-semibold text-white">
              Tus Amigos (<span className="tabular-nums">{friends.length}</span>)
            </div>
            {friends.length === 0 ? (
              <p className="text-sm text-slate-400">
                Aún no has agregado amigos. Comparte tu ID ({profile.playerCode}) o busca jugadores arriba.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {friends.map((f) => (
                  <div
                    key={f.uid}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0D12] border border-white/10"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarWithFrame
                        username={f.username}
                        photoData={f.photoData}
                        frameId={f.equippedFrame}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-white text-sm truncate">{f.username}</div>
                        <div className="text-xs text-slate-400 font-mono tabular-nums">
                          {f.playerCode} · Racha {f.winStreak}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => handleRemoveFriend(f.uid)}
                      title="Eliminar amigo"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-white/5 cursor-pointer"
                    >
                      <UserX className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Leaderboard + Recent Match History */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#131722] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <h2 className="text-lg font-bold text-white">Mejores Rachas</h2>
            </div>
            {leaderboard.length === 0 ? (
              <p className="text-sm text-slate-400">Sin registros todavía.</p>
            ) : (
              <div className="space-y-2.5">
                {leaderboard.map((p, idx) => (
                  <div
                    key={p.uid}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#0B0D12] border border-white/10"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-5 text-center font-mono tabular-nums text-xs font-bold text-amber-400">
                        {idx + 1}
                      </span>
                      <AvatarWithFrame
                        username={p.username}
                        photoData={p.photoData}
                        frameId={p.equippedFrame}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">{p.username}</div>
                        <div className="text-xs text-slate-400 font-mono tabular-nums">
                          {p.totalWins} victorias
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold font-mono tabular-nums text-amber-300">
                        {p.bestStreak}
                      </div>
                      <div className="text-[11px] text-slate-400">racha máx.</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#131722] border border-white/10 rounded-2xl p-6 space-y-3">
            <h3 className="text-base font-bold text-white">Historial Reciente</h3>
            {matchLogs.length === 0 ? (
              <p className="text-xs text-slate-400">Juega una partida para ver tu historial.</p>
            ) : (
              <div className="space-y-2">
                {matchLogs.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between text-xs py-2 border-b border-white/5 last:border-0"
                  >
                    <div>
                      <span className={log.won ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
                        {log.won ? 'Victoria' : 'Derrota'}
                      </span>
                      <span className="text-slate-400"> · {log.mode} · {log.mapId}</span>
                    </div>
                    <div className="font-mono tabular-nums text-amber-300">
                      +{log.rewardSC} SC
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
