import { useCallback, useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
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
import {
  loadOfflineState,
  offlineClaimChallenge,
  offlineEquipLoadout,
  offlinePurchaseCoinPack,
  offlinePurchaseCosmetic,
  offlineRecordMatch,
  offlineUpdateProfile,
  type OfflineState,
} from './services/localPersistence';
import { LocalMatchEngine } from './engine/localMatchEngine';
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

const IS_STANDALONE_HTML =
  typeof window !== 'undefined' && window.location.protocol === 'file:';

export default function App() {
  const [navTab, setNavTab] = useState<NavTab>('arena');

  // Firebase Auth & Profile state (plus offline standalone HTML fallback)
  const [authReady, setAuthReady] = useState(IS_STANDALONE_HTML);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [offlineState, setOfflineState] = useState<OfflineState | null>(() =>
    IS_STANDALONE_HTML ? loadOfflineState() : null
  );
  const [privateData, setPrivateData] = useState<UserPrivateData | null>(
    () => offlineState?.privateData ?? null
  );
  const [publicProfile, setPublicProfile] = useState<PublicProfileData | null>(
    () => offlineState?.publicProfile ?? null
  );
  const [guestId] = useState(
    () => `guest_${Math.random().toString(36).slice(2, 8)}`
  );
  const [guestLoadout, setGuestLoadout] = useState<PlayerLoadout>(DEFAULT_LOADOUT);

  // WebSocket & Local Engine fallback state
  const wsRef = useRef<WebSocket | null>(null);
  const localEngineRef = useRef<LocalMatchEngine | null>(null);
  const [useLocalEngine, setUseLocalEngine] = useState(IS_STANDALONE_HTML);
  const useLocalEngineRef = useRef(IS_STANDALONE_HTML);
  useLocalEngineRef.current = useLocalEngine;

  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [matchSnapshot, setMatchSnapshot] = useState<MatchStateSnapshot | null>(null);
  const snapshotRef = useRef<MatchStateSnapshot | null>(null);
  const [hostRoomId, setHostRoomId] = useState<string | null>(null);
  const [lastRewardSC, setLastRewardSC] = useState<number | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);
  const [matchLogs, setMatchLogs] = useState<MatchLogEntry[]>(
    () => offlineState?.matchLogs ?? []
  );
  const [claimedChallenges, setClaimedChallenges] = useState<string[]>(
    () => offlineState?.claimedChallenges ?? []
  );
  const [claimingChallengeId, setClaimingChallengeId] = useState<string | null>(null);
  const recordedMatchesRef = useRef<Set<string>>(new Set());

  const usingOfflineAccount = !firebaseUser && Boolean(offlineState);
  const isAccountActive = Boolean(firebaseUser) || usingOfflineAccount;
  const localPlayerId = firebaseUser?.uid || offlineState?.publicProfile.uid || guestId;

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

  // Initialize LocalMatchEngine for offline / standalone HTML play
  useEffect(() => {
    const engine = new LocalMatchEngine({
      onMatchState: (snap) => {
        snapshotRef.current = snap;
        setMatchSnapshot(snap);
        setRoomError(null);
      },
      onChatMessage: (msg) => {
        setChatMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg].slice(-120)
        );
      },
      onChatError: (err) => setChatError(err),
      onRoomError: (err) => setRoomError(err),
    });
    localEngineRef.current = engine;
    return () => {
      engine.leaveRoom();
    };
  }, []);

  // Startup Firestore check & Auth listener (skipped on file:// standalone HTML)
  useEffect(() => {
    if (IS_STANDALONE_HTML) {
      return;
    }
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
          setOfflineState(null);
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

  // WebSocket real-time connection with fallback to LocalMatchEngine when standalone/offline
  useEffect(() => {
    if (IS_STANDALONE_HTML) {
      setUseLocalEngine(true);
      return;
    }

    let closedByCleanup = false;
    let reconnectTimer = 0;
    let hasConnectedOnce = false;

    function connect() {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      let ws: WebSocket;
      try {
        ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      } catch {
        setUseLocalEngine(true);
        if (!firebaseUser) {
          const local = loadOfflineState();
          setOfflineState(local);
          setPrivateData(local.privateData);
          setPublicProfile(local.publicProfile);
          setMatchLogs(local.matchLogs);
          setClaimedChallenges(local.claimedChallenges);
        }
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        hasConnectedOnce = true;
        setUseLocalEngine(false);
      };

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
        if (closedByCleanup) return;
        if (!hasConnectedOnce) {
          // Static HTML host without WebSocket server: activate local engine & local persistence
          setUseLocalEngine(true);
          if (!auth.currentUser) {
            const local = loadOfflineState();
            setOfflineState(local);
            setPrivateData(local.privateData);
            setPublicProfile(local.publicProfile);
            setMatchLogs(local.matchLogs);
            setClaimedChallenges(local.claimedChallenges);
          }
          return;
        }
        reconnectTimer = window.setTimeout(connect, 1500);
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
  const offlineRef = useRef(offlineState);
  offlineRef.current = offlineState;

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
    } else if (offlineRef.current) {
      const { nextState, rewardSC } = offlineRecordMatch(offlineRef.current, {
        mapId: matchSnapshot.mapId,
        mode: matchSnapshot.mode,
        won,
        knockouts: localActor.knockouts,
      });
      setOfflineState(nextState);
      setPrivateData(nextState.privateData);
      setPublicProfile(nextState.publicProfile);
      setMatchLogs(nextState.matchLogs);
      setLastRewardSC(rewardSC);
    }
  }, [matchSnapshot, firebaseUser, localPlayerId]);

  const sendWs = useCallback((type: string, payload?: unknown) => {
    const wsReady = wsRef.current && wsRef.current.readyState === WebSocket.OPEN;
    if (!useLocalEngineRef.current && wsReady) {
      wsRef.current!.send(JSON.stringify({ type, payload }));
      return;
    }

    const engine = localEngineRef.current;
    if (!engine) return;
    const p = (payload || {}) as any;

    if (type === 'room:create') {
      engine.createRoom(p);
    } else if (type === 'room:join') {
      setRoomError('En modo HTML sin conexión crea tu propia partida con Bots IA.');
    } else if (type === 'room:start') {
      engine.startMatch();
    } else if (type === 'room:switch_team') {
      engine.switchTeam();
    } else if (type === 'player:input') {
      engine.sendInput(p);
    } else if (type === 'sticker:send') {
      engine.sendSticker(String(p.stickerId || ''));
    } else if (type === 'chat:send') {
      engine.sendChat(p);
    } else if (type === 'room:leave') {
      engine.leaveRoom();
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
      !recordedMatchesRef.current.has(snap.roomId)
    ) {
      const localActor = snap.actors.find((a) => a.id === localPlayerId);
      if (localActor && localActor.knockouts > 0) {
        recordedMatchesRef.current.add(snap.roomId);
        if (firebaseUser && profileRef.current) {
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
        } else if (offlineRef.current) {
          const { nextState } = offlineRecordMatch(offlineRef.current, {
            mapId: snap.mapId,
            mode: 'practica',
            won: false,
            knockouts: localActor.knockouts,
          });
          setOfflineState(nextState);
          setPrivateData(nextState.privateData);
          setPublicProfile(nextState.publicProfile);
          setMatchLogs(nextState.matchLogs);
        }
      }
    }
    sendWs('room:leave');
    snapshotRef.current = null;
    setMatchSnapshot(null);
    setHostRoomId(null);
    setLastRewardSC(null);
  }, [sendWs, firebaseUser, localPlayerId]);

  const handleSignIn = useCallback(async () => {
    if (IS_STANDALONE_HTML || useLocalEngineRef.current) {
      const local = loadOfflineState();
      setOfflineState(local);
      setPrivateData(local.privateData);
      setPublicProfile(local.publicProfile);
      setMatchLogs(local.matchLogs);
      setClaimedChallenges(local.claimedChallenges);
      return;
    }
    await signInWithGoogle();
  }, []);

  const handleSignOut = useCallback(async () => {
    if (firebaseUser) {
      await signOutAccount();
    }
  }, [firebaseUser]);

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
      } else if (offlineState) {
        const nextOffline = offlineEquipLoadout(offlineState, next);
        setOfflineState(nextOffline);
        setPublicProfile(nextOffline.publicProfile);
      } else {
        setGuestLoadout(next);
      }
    },
    [activeLoadout, firebaseUser, publicProfile, offlineState]
  );

  const handleBuyCosmetic = useCallback(
    async (item: CosmeticItem) => {
      if (firebaseUser && privateData) {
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
      } else if (offlineState) {
        const { nextState } = offlinePurchaseCosmetic(offlineState, item);
        soundEngine.playCoin();
        setOfflineState(nextState);
        setPrivateData(nextState.privateData);
        if (item.category !== 'sticker') {
          const nextLoadout = { ...activeLoadout };
          if (item.category === 'suit') nextLoadout.suit = item.id;
          else if (item.category === 'hat') nextLoadout.hat = item.id;
          else if (item.category === 'accessory') nextLoadout.accessory = item.id;
          else if (item.category === 'frame') nextLoadout.frame = item.id;
          const equippedState = offlineEquipLoadout(nextState, nextLoadout);
          setOfflineState(equippedState);
          setPublicProfile(equippedState.publicProfile);
        }
      }
    },
    [firebaseUser, privateData, offlineState, activeLoadout, handleEquipItem]
  );

  const handleClaimChallenge = useCallback(
    async (challenge: ChallengeDefinition) => {
      if (claimedChallenges.includes(challenge.id)) return;
      if (firebaseUser && privateData) {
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
      } else if (offlineState) {
        const { nextState } = offlineClaimChallenge(offlineState, challenge);
        soundEngine.playCoin();
        setOfflineState(nextState);
        setPrivateData(nextState.privateData);
        setClaimedChallenges(nextState.claimedChallenges);
      }
    },
    [firebaseUser, privateData, offlineState, claimedChallenges]
  );

  const handleBuyCoinPack = useCallback(
    async (pack: SlapCoinPack) => {
      if (firebaseUser && privateData) {
        const newCoins = await purchaseCoinPack(firebaseUser.uid, pack, privateData.slapCoins);
        soundEngine.playCoin();
        setPrivateData((prev) => (prev ? { ...prev, slapCoins: newCoins } : prev));
      } else if (offlineState) {
        const { nextState } = offlinePurchaseCoinPack(offlineState, pack);
        soundEngine.playCoin();
        setOfflineState(nextState);
        setPrivateData(nextState.privateData);
      }
    },
    [firebaseUser, privateData, offlineState]
  );

  const handleSaveProfile = useCallback(
    async (username: string, photoData: string) => {
      if (firebaseUser) {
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
      } else if (offlineState) {
        const nextState = offlineUpdateProfile(offlineState, username, photoData);
        setOfflineState(nextState);
        setPublicProfile(nextState.publicProfile);
      }
    },
    [firebaseUser, offlineState]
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

            {/* Zone 3: Primary action + standalone HTML download */}
            <div className="shrink-0 flex items-center gap-2.5">
              {!IS_STANDALONE_HTML && !useLocalEngine && (
                <a
                  href="/api/download-html"
                  download="SlapRoyale-3D.html"
                  title="Descargar el juego completo en un único archivo HTML"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span>HTML</span>
                </a>
              )}
              {isAccountActive && publicProfile ? (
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
              isAuthenticated={isAccountActive}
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
              isAuthenticated={isAccountActive}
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
              isAuthenticated={isAccountActive}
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
