import type {
  ChallengeDefinition,
  CosmeticItem,
  GameMode,
  MapId,
  PlayerLoadout,
  SlapCoinPack,
} from '../types/game';
import type { MatchLogEntry, PublicProfileData, UserPrivateData } from './firebase';

const STORAGE_KEY = 'slaproyale_offline_state_v1';

export interface OfflineState {
  privateData: UserPrivateData;
  publicProfile: PublicProfileData;
  matchLogs: MatchLogEntry[];
  claimedChallenges: string[];
}

function defaultOfflineState(): OfflineState {
  const uid = `local_${Math.random().toString(36).slice(2, 8)}`;
  const playerCode = `SR-L${Math.floor(1000 + Math.random() * 9000)}`;
  return {
    privateData: {
      uid,
      email: 'local@slaproyale.html',
      playerCode,
      slapCoins: 650,
      ownedItems: ['suit_classic', 'hat_none', 'acc_none', 'frame_none'],
    },
    publicProfile: {
      uid,
      playerCode,
      username: 'Jugador Local',
      usernameLower: 'jugador local',
      photoData: '',
      equippedFrame: 'frame_none',
      equippedSuit: 'suit_classic',
      equippedHat: 'hat_none',
      equippedAccessory: 'acc_none',
      winStreak: 0,
      bestStreak: 0,
      totalWins: 0,
      totalKnockouts: 0,
    },
    matchLogs: [],
    claimedChallenges: [],
  };
}

export function loadOfflineState(): OfflineState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as OfflineState;
      if (parsed && parsed.privateData && parsed.publicProfile) {
        return {
          ...defaultOfflineState(),
          ...parsed,
          matchLogs: Array.isArray(parsed.matchLogs) ? parsed.matchLogs : [],
          claimedChallenges: Array.isArray(parsed.claimedChallenges) ? parsed.claimedChallenges : [],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  const fresh = defaultOfflineState();
  saveOfflineState(fresh);
  return fresh;
}

export function saveOfflineState(state: OfflineState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function offlineEquipLoadout(state: OfflineState, loadout: PlayerLoadout): OfflineState {
  const next: OfflineState = {
    ...state,
    publicProfile: {
      ...state.publicProfile,
      equippedSuit: loadout.suit,
      equippedHat: loadout.hat,
      equippedAccessory: loadout.accessory,
      equippedFrame: loadout.frame,
    },
  };
  saveOfflineState(next);
  return next;
}

export function offlinePurchaseCosmetic(
  state: OfflineState,
  item: CosmeticItem
): { nextState: OfflineState; newCoins: number; newOwned: string[] } {
  if (state.privateData.ownedItems.includes(item.id)) {
    throw new Error('Ya posees este artículo.');
  }
  if (state.privateData.slapCoins < item.priceSC) {
    throw new Error('No tienes suficientes SlapCoins (SC).');
  }
  const newCoins = state.privateData.slapCoins - item.priceSC;
  const newOwned = [...state.privateData.ownedItems, item.id];
  const nextState: OfflineState = {
    ...state,
    privateData: {
      ...state.privateData,
      slapCoins: newCoins,
      ownedItems: newOwned,
    },
  };
  saveOfflineState(nextState);
  return { nextState, newCoins, newOwned };
}

export function offlinePurchaseCoinPack(
  state: OfflineState,
  pack: SlapCoinPack
): { nextState: OfflineState; newCoins: number } {
  const newCoins = Math.min(10000000, state.privateData.slapCoins + pack.amountSC + pack.bonusSC);
  const nextState: OfflineState = {
    ...state,
    privateData: {
      ...state.privateData,
      slapCoins: newCoins,
    },
  };
  saveOfflineState(nextState);
  return { nextState, newCoins };
}

export function offlineClaimChallenge(
  state: OfflineState,
  challenge: ChallengeDefinition
): { nextState: OfflineState; newCoins: number } {
  const newCoins = Math.min(10000000, state.privateData.slapCoins + challenge.rewardSC);
  const nextState: OfflineState = {
    ...state,
    privateData: {
      ...state.privateData,
      slapCoins: newCoins,
    },
    claimedChallenges: state.claimedChallenges.includes(challenge.id)
      ? state.claimedChallenges
      : [...state.claimedChallenges, challenge.id],
  };
  saveOfflineState(nextState);
  return { nextState, newCoins };
}

export function offlineRecordMatch(
  state: OfflineState,
  params: { mapId: MapId; mode: GameMode; won: boolean; knockouts: number }
): {
  nextState: OfflineState;
  rewardSC: number;
} {
  const isPractice = params.mode === 'practica';
  let nextStreak = state.publicProfile.winStreak;
  let rewardSC = 0;

  if (isPractice) {
    rewardSC = 20 + Math.min(60, params.knockouts * 10);
  } else if (params.won) {
    nextStreak = state.publicProfile.winStreak + 1;
    rewardSC = 120 + params.knockouts * 35 + Math.min(250, nextStreak * 25);
  } else {
    nextStreak = 0;
    rewardSC = 25 + params.knockouts * 15;
  }

  const nextBest = Math.max(state.publicProfile.bestStreak, nextStreak);
  const nextWins = state.publicProfile.totalWins + (!isPractice && params.won ? 1 : 0);
  const nextKOs = state.publicProfile.totalKnockouts + params.knockouts;
  const nextCoins = Math.min(10000000, state.privateData.slapCoins + rewardSC);

  const logEntry: MatchLogEntry = {
    id: `lm_${Date.now().toString(36)}`,
    mapId: params.mapId,
    mode: params.mode,
    won: params.won,
    knockouts: params.knockouts,
    streakAfter: nextStreak,
    rewardSC,
  };

  const nextState: OfflineState = {
    ...state,
    privateData: {
      ...state.privateData,
      slapCoins: nextCoins,
    },
    publicProfile: {
      ...state.publicProfile,
      winStreak: nextStreak,
      bestStreak: nextBest,
      totalWins: nextWins,
      totalKnockouts: nextKOs,
    },
    matchLogs: [logEntry, ...state.matchLogs].slice(0, 30),
  };
  saveOfflineState(nextState);
  return { nextState, rewardSC };
}

export function offlineUpdateProfile(
  state: OfflineState,
  username: string,
  photoData: string
): OfflineState {
  const cleanName = username.trim().slice(0, 24);
  if (cleanName.length < 2) {
    throw new Error('El nombre de usuario debe tener al menos 2 caracteres.');
  }
  const nextState: OfflineState = {
    ...state,
    publicProfile: {
      ...state.publicProfile,
      username: cleanName,
      usernameLower: cleanName.toLowerCase(),
      photoData: photoData.slice(0, 65000),
    },
  };
  saveOfflineState(nextState);
  return nextState;
}
