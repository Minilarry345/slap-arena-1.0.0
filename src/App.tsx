import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  claimChallengeReward,
  equipLoadout,
  loadClaimedChallenges,
  loadMatchLogs,
  loadOrCreateAccount,
  purchaseCoinPack,
  purchaseCosmetic,
  recordMatchResult,
  signInWithGoogle,
  signOutAccount,
  testFirestoreConnection,
  updateProfileInfo,
  type MatchLogEntry,
  type PublicProfileData,
  type UserPrivateData,
} from './services/firebase';
import { soundEngine } from './engine/soundEffects';
import {
  CHALLENGE_CATALOG,
  COSMETIC_CATALOG,
  type BotDifficulty,
  type ChallengeDefinition,
  type ChatMessage,
  type CosmeticItem,
  type GameMode,
  type MapId,
  type MatchStateSnapshot,
  type PlayerInputState,
  type PlayerLoadout,
  type RoomSummary,
  type SlapCoinPack,
} from './types/game';
import { LobbyView } from './components/LobbyView';
import { PracticeView } from './components/PracticeView';
import { LockerView } from './components/LockerView';
import { ShopView } from './components/ShopView';
import { ChallengesView, computeChallengeProgress } from './components/ChallengesView';
import { SocialProfileView } from './components/SocialProfileView';
import { MatchView } from './components/MatchView';
import { ChatWidget } from './components/ChatWidget';
import { ErrorBoundary } from './components/ErrorBoundary';

type NavTab = 'arena' | 'practica' | 'desafios' | 'casillero' | 'tienda' | 'amigos';

const DEFAULT_LOADOUT: PlayerLoadout = {
  suit: 'suit_classic',
  hat: 'hat_none',
  accessory: 'acc_none',
  frame: 'frame_none',
};

export default function App() {
  const [navTab, setNavTab] = useState<NavTab>('arena');

  // Firebase Auth & Profile state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [privateData, setPrivateData] = useState<UserPrivateData | null>(null);
  const [publicProfile, setPublicProfile] = useState<PublicProfileData | null>(null);
  const [guestId] = useState(
    () => `guest_${Math.random().toString(36).slice(2, 8)}`
  );
  const [guestLoadout, setGuestLoadout] = useState<PlayerLoadout>(DEFAULT_LOADOUT);

  // WebSocket & Room state
  const wsRef = useRef<WebSocket | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [matchSnapshot, setMatchSnapshot] = useState<MatchStateSnapshot | null>(null);
  const snapshotRef = useRef<MatchStateSnapshot | null>(null);
  const [hostRoomId, setHostRoomId] = useState<string | null>(null);
  const [lastRewardSC, setLastRewardSC] = useState<number | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);
  const [matchLogs, setMatchLogs] = useState<MatchLogEntry[]>([]);
  const [claimedChallenges, setClaimedChallenges] = useState<string[]>([]);
  const [claimingChallengeId, setClaimingChallengeId] = useState<string | null>(null);
  const recordedMatchesRef = useRef<Set<string>>(new Set());

  const localPlayerId = firebaseUser?.uid || guestId;
  const activeLoadout: PlayerLoadout = publicProfile
    ? {
        suit: publicProfile.equippedSuit,
        hat: publicProfile.equippedHat,
        accessory: publicProfile.equippedAccessory,
        frame: publicProfile.equippedFrame,
      }
    : guestLoadout;

  const activeUsername = publicProfile?.username || 'Invitado';
  const activePlayerCode = publicProfile?.playerCode || 'MODO-INV';
  const activeCoins = privateData?.slapCoins ?? 0;
  const freeItemIds = COSMETIC_CATALOG.filter((c) => c.priceSC === 0).map((c) => c.id);
  const activeOwned = Array.from(
    new Set([...freeItemIds, ...(privateData?.ownedItems ?? [])])
  );

  // Startup Firestore check & Auth listener
  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const [{ privateData: priv, publicProfile: pub }, logs, claimed] = await Promise.all([
            loadOrCreateAccount(user),
            loadMatchLogs(user.uid),
            loadClaimedChallenges(user.uid),
          ]);
          setPrivateData(priv);
          setPublicProfile(pub);
          setMatchLogs(logs);
          setClaimedChallenges(claimed);
        } catch (err) {
          console.error('Error loading account:', err);
        }
      } else {
        setPrivateData(null);
        setPublicProfile(null);
        setMatchLogs([]);
        setClaimedChallenges([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // WebSocket real-time connection with auto-reconnect
  useEffect(() => {
    let closedByCleanup = false;
    let reconnectTimer = 0;

    function connect() {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'welcome') {
            setRooms(msg.payload?.rooms || []);
            const initialChat = Array.isArray(msg.payload?.chatMessages)
              ? (msg.payload.chatMessages as ChatMessage[])
              : [];
            if (initialChat.length > 0) {
              setChatMessages((prev) => {
                const existing = new Set(prev.map((m) => m.id));
                const added = initialChat.filter((m) => !existing.has(m.id));
                return [...prev, ...added].slice(-120);
              });
            }
          } else if (msg.type === 'rooms:list') {
            setRooms(msg.payload || []);
          } else if (msg.type === 'room:error') {
            setRoomError(String(msg.payload || 'Error en la sala'));
          } else if (msg.type === 'match:state') {
            const snap = msg.payload as MatchStateSnapshot;
            snapshotRef.current = snap;
            setMatchSnapshot(snap);
            setRoomError(null);
          } else if (msg.type === 'chat:history') {
            const incoming = Array.isArray(msg.payload) ? (msg.payload as ChatMessage[]) : [];
            setChatMessages((prev) => {
              const existing = new Set(prev.map((m) => m.id));
              const added = incoming.filter((m) => !existing.has(m.id));
              return [...prev, ...added].slice(-120);
            });
          } else if (msg.type === 'chat:message') {
            const incoming = msg.payload as ChatMessage;
            if (incoming && incoming.id) {
              setChatMessages((prev) =>
                prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming].slice(-120)
              );
            }
          } else if (msg.type === 'chat:error') {
            setChatError(String(msg.payload || 'Mensaje no permitido.'));
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (!closedByCleanup) {
          reconnectTimer = window.setTimeout(connect, 1500);
        }
      };
    }

    connect();
    return () => {
      closedByCleanup = true;
      clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  // Record match outcome & win streak automatically on elimination or match finish
  const profileRef = useRef(publicProfile);
  profileRef.current = publicProfile;
  const coinsRef = useRef(activeCoins);
  coinsRef.current = activeCoins;

  useEffect(() => {
    if (!matchSnapshot) return;
    if (recordedMatchesRef.current.has(matchSnapshot.roomId)) return;

    const localActor = matchSnapshot.actors.find((a) => a.id === localPlayerId);
    if (!localActor) return;

    const isPractice = matchSnapshot.mode === 'practica';
    const fellOffInLiveMatch =
      !isPractice && matchSnapshot.status === 'playing' && !localActor.alive;
    const matchEnded = matchSnapshot.status === 'finished';

    if (!fellOffInLiveMatch && !matchEnded) return;

    recordedMatchesRef.current.add(matchSnapshot.roomId);

    const won =
      matchEnded &&
      (matchSnapshot.winnerIds.includes(localPlayerId) ||
        (matchSnapshot.mode === 'equipos' && localActor.team === matchSnapshot.winnerTeam));

    if (won) {
      soundEngine.playVictory();
    }

    if (firebaseUser && profileRef.current) {
      recordMatchResult(firebaseUser.uid, {
        mapId: matchSnapshot.mapId,
        mode: matchSnapshot.mode,
        won,
        knockouts: localActor.knockouts,
        currentProfile: profileRef.current,
        currentCoins: coinsRef.current,
      })
        .then((res) => {
          setLastRewardSC(res.rewardSC);
          setPublicProfile((prev) =>
            prev
              ? {
                  ...prev,
                  winStreak: res.winStreak,
                  bestStreak: res.bestStreak,
                  totalWins: res.totalWins,
                  totalKnockouts: res.totalKnockouts,
                }
              : prev
          );
          setPrivateData((prev) =>
            prev ? { ...prev, slapCoins: res.slapCoins } : prev
          );
          loadMatchLogs(firebaseUser.uid).then(setMatchLogs).catch(() => {});
        })
        .catch((err) => console.error('Failed to record match result:', err));
    }
  }, [matchSnapshot, firebaseUser, localPlayerId]);

  const sendWs = useCallback((type: string, payload?: unknown) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, payload }));
    }
  }, []);

  const handleSendChat = useCallback(
    (text: string, channel: 'global' | 'sala') => {
      sendWs('chat:send', {
        text,
        channel,
        senderId: localPlayerId,
        username: activeUsername,
      });
    },
    [sendWs, localPlayerId, activeUsername]
  );

  const handleCreateRoom = useCallback(
    (config: {
      name: string;
      mapId: MapId;
      mode: GameMode;
      maxPlayers: number;
      fillWithBots: boolean;
      autoStart: boolean;
      botDifficulty?: BotDifficulty;
    }) => {
      setLastRewardSC(null);
      setRoomError(null);
      sendWs('room:create', {
        ...config,
        playerId: localPlayerId,
        username: activeUsername,
        playerCode: activePlayerCode,
        loadout: activeLoadout,
        winStreak: publicProfile?.winStreak ?? 0,
        photoData: publicProfile?.photoData ?? '',
      });
      setHostRoomId('pending');
    },
    [sendWs, localPlayerId, activeUsername, activePlayerCode, activeLoadout, publicProfile]
  );

  useEffect(() => {
    if (matchSnapshot && hostRoomId === 'pending') {
      setHostRoomId(matchSnapshot.roomId);
    }
  }, [matchSnapshot, hostRoomId]);

  const handleJoinRoom = useCallback(
    (roomIdOrCode: string) => {
      setLastRewardSC(null);
      setRoomError(null);
      setHostRoomId(null);
      sendWs('room:join', {
        roomId: roomIdOrCode,
        playerId: localPlayerId,
        username: activeUsername,
        playerCode: activePlayerCode,
        loadout: activeLoadout,
        winStreak: publicProfile?.winStreak ?? 0,
        photoData: publicProfile?.photoData ?? '',
      });
    },
    [sendWs, localPlayerId, activeUsername, activePlayerCode, activeLoadout, publicProfile]
  );

  const handleLaunchPractice = useCallback(
    (mapId: MapId, botCount: number, difficulty: BotDifficulty) => {
      handleCreateRoom({
        name: 'Práctica IA',
        mapId,
        mode: 'practica',
        maxPlayers: Math.max(4, Math.min(8, botCount + 1)),
        fillWithBots: true,
        autoStart: true,
        botDifficulty: difficulty,
      });
    },
    [handleCreateRoom]
  );

  const handleLeaveMatch = useCallback(() => {
    const snap = snapshotRef.current;
    if (
      snap &&
      snap.mode === 'practica' &&
      firebaseUser &&
      profileRef.current &&
      !recordedMatchesRef.current.has(snap.roomId)
    ) {
      const localActor = snap.actors.find((a) => a.id === localPlayerId);
      if (localActor && localActor.knockouts > 0) {
        recordedMatchesRef.current.add(snap.roomId);
        recordMatchResult(firebaseUser.uid, {
          mapId: snap.mapId,
          mode: 'practica',
          won: false,
          knockouts: localActor.knockouts,
          currentProfile: profileRef.current,
          currentCoins: coinsRef.current,
        })
          .then((res) => {
            setPublicProfile((prev) =>
              prev ? { ...prev, totalKnockouts: res.totalKnockouts } : prev
            );
            setPrivateData((prev) =>
              prev ? { ...prev, slapCoins: res.slapCoins } : prev
            );
            loadMatchLogs(firebaseUser.uid).then(setMatchLogs).catch(() => {});
          })
          .catch(() => {});
      }
    }
    sendWs('room:leave');
    snapshotRef.current = null;
    setMatchSnapshot(null);
    setHostRoomId(null);
    setLastRewardSC(null);
  }, [sendWs, firebaseUser, localPlayerId]);

  const handleSignIn = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutAccount();
  }, []);

  const handleEquipItem = useCallback(
    async (item: CosmeticItem) => {
      if (item.category === 'sticker') return;
      const next: PlayerLoadout = { ...activeLoadout };
      if (item.category === 'suit') next.suit = item.id;
      else if (item.category === 'hat') next.hat = item.id;
      else if (item.category === 'accessory') next.accessory = item.id;
      else if (item.category === 'frame') next.frame = item.id;

      if (firebaseUser && publicProfile) {
        await equipLoadout(firebaseUser.uid, next);
        setPublicProfile((prev) =>
          prev
            ? {
                ...prev,
                equippedSuit: next.suit,
                equippedHat: next.hat,
                equippedAccessory: next.accessory,
                equippedFrame: next.frame,
              }
            : prev
        );
      } else {
        setGuestLoadout(next);
      }
    },
    [activeLoadout, firebaseUser, publicProfile]
  );

  const handleBuyCosmetic = useCallback(
    async (item: CosmeticItem) => {
      if (!firebaseUser || !privateData) return;
      const { newCoins, newOwned } = await purchaseCosmetic(
        firebaseUser.uid,
        item,
        privateData.slapCoins,
        privateData.ownedItems
      );
      soundEngine.playCoin();
      setPrivateData((prev) =>
        prev ? { ...prev, slapCoins: newCoins, ownedItems: newOwned } : prev
      );
      if (item.category !== 'sticker') {
        await handleEquipItem(item);
      }
    },
    [firebaseUser, privateData, handleEquipItem]
  );

  const handleClaimChallenge = useCallback(
    async (challenge: ChallengeDefinition) => {
      if (!firebaseUser || !privateData) return;
      if (claimedChallenges.includes(challenge.id)) return;
      setClaimingChallengeId(challenge.id);
      try {
        const newCoins = await claimChallengeReward(
          firebaseUser.uid,
          challenge,
          privateData.slapCoins
        );
        soundEngine.playCoin();
        setPrivateData((prev) => (prev ? { ...prev, slapCoins: newCoins } : prev));
        setClaimedChallenges((prev) =>
          prev.includes(challenge.id) ? prev : [...prev, challenge.id]
        );
      } finally {
        setClaimingChallengeId(null);
      }
    },
    [firebaseUser, privateData, claimedChallenges]
  );

  const handleBuyCoinPack = useCallback(
    async (pack: SlapCoinPack) => {
      if (!firebaseUser || !privateData) return;
      const newCoins = await purchaseCoinPack(firebaseUser.uid, pack, privateData.slapCoins);
      soundEngine.playCoin();
      setPrivateData((prev) => (prev ? { ...prev, slapCoins: newCoins } : prev));
    },
    [firebaseUser, privateData]
  );

  const handleSaveProfile = useCallback(
    async (username: string, photoData: string) => {
      if (!firebaseUser) return;
      await updateProfileInfo(firebaseUser.uid, username, photoData);
      setPublicProfile((prev) =>
        prev
          ? {
              ...prev,
              username: username.trim().slice(0, 24),
              usernameLower: username.trim().toLowerCase().slice(0, 24),
              photoData,
            }
          : prev
      );
    },
    [firebaseUser]
  );

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#0B0D12] text-slate-100 flex flex-col">
        {/* Top Bar Contract: Exactly 3 zones separated by gap-8 */}
        <header className="sticky top-0 z-30 bg-[#0B0D12]/95 border-b border-white/10">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single-line Brand Title */}
            <button
              onClick={() => setNavTab('arena')}
              className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              SlapRoyale 3D
            </button>

            {/* Zone 2: concise single-line text nav links */}
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
              {(
                [
                  { id: 'arena', label: 'Arena' },
                  { id: 'practica', label: 'Práctica IA' },
                  { id: 'desafios', label: 'Desafíos' },
                  { id: 'casillero', label: 'Casillero' },
                  { id: 'tienda', label: 'Tienda' },
                  { id: 'amigos', label: 'Amigos' },
                ] as const
              ).map((item) => {
                const claimableCount =
                  item.id === 'desafios'
                    ? CHALLENGE_CATALOG.filter(
                        (c) =>
                          computeChallengeProgress(c.metric, publicProfile, matchLogs, activeOwned) >=
                            c.target && !claimedChallenges.includes(c.id)
                      ).length
                    : 0;
                return (
                  <button
                    key={item.id}
                    onClick={() => setNavTab(item.id)}
                    className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 inline-flex items-center gap-1.5 ${
                      navTab === item.id
                        ? 'text-amber-400 border-amber-400'
                        : 'text-slate-300 border-transparent hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    {claimableCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-bold font-mono tabular-nums leading-none">
                        {claimableCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: 1 primary action */}
            <div className="shrink-0">
              {firebaseUser && publicProfile ? (
                <button
                  onClick={() => setNavTab('amigos')}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                >
                  {publicProfile.username} · {activeCoins.toLocaleString('es-ES')} SC
                </button>
              ) : (
                <button
                  disabled={!authReady}
                  onClick={handleSignIn}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Iniciar Sesión
                </button>
              )}
            </div>
          </div>

          {/* Mobile Nav */}
          <div className="md:hidden flex items-center justify-around overflow-x-auto border-t border-white/10 px-2 py-2 text-xs font-medium">
            {(
              [
                { id: 'arena', label: 'Arena' },
                { id: 'practica', label: 'Práctica' },
                { id: 'desafios', label: 'Desafíos' },
                { id: 'casillero', label: 'Casillero' },
                { id: 'tienda', label: 'Tienda' },
                { id: 'amigos', label: 'Amigos' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => setNavTab(item.id)}
                className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                  navTab === item.id ? 'text-amber-400 font-bold' : 'text-slate-400'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1">
          {matchSnapshot ? (
            <MatchView
              snapshot={matchSnapshot}
              snapshotRef={snapshotRef}
              localPlayerId={localPlayerId}
              isHost={hostRoomId === matchSnapshot.roomId}
              lastRewardSC={lastRewardSC}
              currentWinStreak={publicProfile?.winStreak ?? 0}
              ownedItems={activeOwned}
              onSendInput={(inp) => sendWs('player:input', inp)}
              onSendSticker={(stickerId) => sendWs('sticker:send', { stickerId })}
              onStartMatch={() => sendWs('room:start')}
              onSwitchTeam={() => sendWs('room:switch_team')}
              onLeaveMatch={handleLeaveMatch}
            />
          ) : navTab === 'arena' ? (
            <LobbyView
              username={activeUsername}
              playerCode={activePlayerCode}
              photoData={publicProfile?.photoData || ''}
              loadout={activeLoadout}
              winStreak={publicProfile?.winStreak ?? 0}
              bestStreak={publicProfile?.bestStreak ?? 0}
              slapCoins={activeCoins}
              rooms={rooms}
              roomError={roomError}
              onRefreshRooms={() => sendWs('rooms:fetch')}
              onCreateRoom={handleCreateRoom}
              onJoinRoom={handleJoinRoom}
              onGoToPractice={() => setNavTab('practica')}
            />
          ) : navTab === 'practica' ? (
            <PracticeView onLaunchPractice={handleLaunchPractice} />
          ) : navTab === 'desafios' ? (
            <ChallengesView
              isAuthenticated={Boolean(firebaseUser)}
              slapCoins={activeCoins}
              profile={publicProfile}
              matchLogs={matchLogs}
              ownedItems={activeOwned}
              claimedChallengeIds={claimedChallenges}
              claimingId={claimingChallengeId}
              onRequireAuth={handleSignIn}
              onClaimChallenge={handleClaimChallenge}
              onGoToShop={() => setNavTab('tienda')}
            />
          ) : navTab === 'casillero' ? (
            <LockerView
              username={activeUsername}
              photoData={publicProfile?.photoData || ''}
              ownedItems={activeOwned}
              loadout={activeLoadout}
              onEquipItem={handleEquipItem}
              onGoToShop={() => setNavTab('tienda')}
            />
          ) : navTab === 'tienda' ? (
            <ShopView
              isAuthenticated={Boolean(firebaseUser)}
              slapCoins={activeCoins}
              ownedItems={activeOwned}
              loadout={activeLoadout}
              onRequireAuth={handleSignIn}
              onBuyCosmetic={handleBuyCosmetic}
              onEquipCosmetic={handleEquipItem}
              onBuyCoinPack={handleBuyCoinPack}
              onGoToChallenges={() => setNavTab('desafios')}
            />
          ) : (
            <SocialProfileView
              isAuthenticated={Boolean(firebaseUser)}
              profile={publicProfile}
              slapCoins={activeCoins}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onSaveProfile={handleSaveProfile}
            />
          )}
        </main>

        <ChatWidget
          messages={chatMessages}
          localPlayerId={localPlayerId}
          inRoom={Boolean(matchSnapshot)}
          currentRoomId={matchSnapshot?.roomId ?? null}
          chatError={chatError}
          onClearChatError={() => setChatError(null)}
          onSendMessage={handleSendChat}
        />
      </div>
    </ErrorBoundary>
  );
}
