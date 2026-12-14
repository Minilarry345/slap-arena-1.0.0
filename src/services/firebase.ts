import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  COSMETIC_CATALOG,
  type ChallengeDefinition,
  type CosmeticItem,
  type GameMode,
  type MapId,
  type PlayerLoadout,
  type SlapCoinPack,
} from '../types/game';

const app = initializeApp(firebaseConfig);
export const db = getFirestoreWithDatabase(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

import { getFirestore } from 'firebase/firestore';
function getFirestoreWithDatabase(firebaseApp: ReturnType<typeof initializeApp>) {
  return getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export interface UserPrivateData {
  uid: string;
  email: string;
  playerCode: string;
  slapCoins: number;
  ownedItems: string[];
}

export interface PublicProfileData {
  uid: string;
  playerCode: string;
  username: string;
  usernameLower: string;
  photoData: string;
  equippedFrame: string;
  equippedSuit: string;
  equippedHat: string;
  equippedAccessory: string;
  winStreak: number;
  bestStreak: number;
  totalWins: number;
  totalKnockouts: number;
}

export interface FriendRecord {
  ownerUid: string;
  friendUid: string;
  playerCode: string;
  username: string;
}

export interface MatchLogEntry {
  id: string;
  mapId: MapId;
  mode: GameMode;
  won: boolean;
  knockouts: number;
  streakAfter: number;
  rewardSC: number;
}

export async function signInWithGoogle(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function makePlayerCode(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  }
  const num = (hash % 9000) + 1000;
  const suffix = uid.slice(0, 2).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
  return `SR-${suffix}${num}`;
}

const STARTER_ITEMS = ['suit_classic', 'hat_none', 'acc_none', 'frame_none'];

export async function loadOrCreateAccount(
  user: User,
  preferredUsername?: string
): Promise<{ privateData: UserPrivateData; publicProfile: PublicProfileData; isNew: boolean }> {
  const uid = user.uid;
  const privRef = doc(db, 'users', uid);
  const pubRef = doc(db, 'publicProfiles', uid);

  let privSnap;
  try {
    privSnap = await getDoc(privRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  let pubSnap;
  try {
    pubSnap = await getDoc(pubRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `publicProfiles/${uid}`);
  }

  if (privSnap.exists() && pubSnap.exists()) {
    const priv = privSnap.data() as UserPrivateData;
    const pub = pubSnap.data() as PublicProfileData;
    return { privateData: priv, publicProfile: pub, isNew: false };
  }

  const playerCode = makePlayerCode(uid);
  const rawName = (preferredUsername || user.displayName || 'Luchador').trim().slice(0, 20);
  const username = rawName.length >= 2 ? rawName : 'Luchador';
  const photoData = (user.photoURL || '').slice(0, 65000);

  const privatePayload = {
    uid,
    email: (user.email || 'jugador@slaproyale.app').slice(0, 160),
    playerCode,
    slapCoins: 650,
    ownedItems: STARTER_ITEMS,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const publicPayload = {
    uid,
    playerCode,
    username,
    usernameLower: username.toLowerCase(),
    photoData,
    equippedFrame: 'frame_none',
    equippedSuit: 'suit_classic',
    equippedHat: 'hat_none',
    equippedAccessory: 'acc_none',
    winStreak: 0,
    bestStreak: 0,
    totalWins: 0,
    totalKnockouts: 0,
    isPublicProfile: true,
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    if (!privSnap.exists()) batch.set(privRef, privatePayload);
    if (!pubSnap.exists()) batch.set(pubRef, publicPayload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  return {
    privateData: {
      uid,
      email: privatePayload.email,
      playerCode,
      slapCoins: 650,
      ownedItems: STARTER_ITEMS,
    },
    publicProfile: {
      uid,
      playerCode,
      username,
      usernameLower: username.toLowerCase(),
      photoData,
      equippedFrame: 'frame_none',
      equippedSuit: 'suit_classic',
      equippedHat: 'hat_none',
      equippedAccessory: 'acc_none',
      winStreak: 0,
      bestStreak: 0,
      totalWins: 0,
      totalKnockouts: 0,
    },
    isNew: true,
  };
}

export async function updateProfileInfo(
  uid: string,
  username: string,
  photoData: string
): Promise<void> {
  const cleanName = username.trim().slice(0, 24);
  if (cleanName.length < 2) {
    throw new Error('El nombre de usuario debe tener al menos 2 caracteres.');
  }
  const safePhoto = photoData.slice(0, 65000);
  const path = `publicProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      username: cleanName,
      usernameLower: cleanName.toLowerCase(),
      photoData: safePhoto,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function equipLoadout(uid: string, loadout: PlayerLoadout): Promise<void> {
  const path = `publicProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      equippedFrame: loadout.frame,
      equippedSuit: loadout.suit,
      equippedHat: loadout.hat,
      equippedAccessory: loadout.accessory,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function purchaseCosmetic(
  uid: string,
  item: CosmeticItem,
  currentCoins: number,
  ownedItems: string[]
): Promise<{ newCoins: number; newOwned: string[] }> {
  if (ownedItems.includes(item.id)) {
    throw new Error('Ya posees este artículo.');
  }
  if (currentCoins < item.priceSC) {
    throw new Error('No tienes suficientes SlapCoins (SC).');
  }
  const newCoins = currentCoins - item.priceSC;
  const newOwned = [...ownedItems, item.id].slice(0, 100);
  const purchaseId = `buy_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      slapCoins: newCoins,
      ownedItems: newOwned,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'purchases', purchaseId), {
      ownerUid: uid,
      itemId: item.id,
      itemType: item.category === 'frame' ? 'frame' : 'cosmetic',
      amountSC: -item.priceSC,
      priceUsd: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  return { newCoins, newOwned };
}

export async function purchaseCoinPack(
  uid: string,
  pack: SlapCoinPack,
  currentCoins: number
): Promise<number> {
  const totalAdded = pack.amountSC + pack.bonusSC;
  const newCoins = Math.min(10000000, currentCoins + totalAdded);
  const purchaseId = `pack_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      slapCoins: newCoins,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'purchases', purchaseId), {
      ownerUid: uid,
      itemId: pack.id,
      itemType: 'coin_pack',
      amountSC: totalAdded,
      priceUsd: pack.priceUsd,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  return newCoins;
}

export async function recordMatchResult(
  uid: string,
  params: {
    mapId: MapId;
    mode: GameMode;
    won: boolean;
    knockouts: number;
    currentProfile: PublicProfileData;
    currentCoins: number;
  }
): Promise<{
  winStreak: number;
  bestStreak: number;
  totalWins: number;
  totalKnockouts: number;
  slapCoins: number;
  rewardSC: number;
}> {
  const { mapId, mode, won, knockouts, currentProfile, currentCoins } = params;
  const isPractice = mode === 'practica';

  let nextStreak = currentProfile.winStreak;
  let rewardSC = 0;

  if (isPractice) {
    rewardSC = 20 + Math.min(60, knockouts * 10);
  } else if (won) {
    nextStreak = currentProfile.winStreak + 1;
    rewardSC = 120 + knockouts * 35 + Math.min(250, nextStreak * 25);
  } else {
    nextStreak = 0;
    rewardSC = 25 + knockouts * 15;
  }

  const nextBest = Math.max(currentProfile.bestStreak, nextStreak);
  const nextWins = currentProfile.totalWins + (!isPractice && won ? 1 : 0);
  const nextKOs = currentProfile.totalKnockouts + knockouts;
  const nextCoins = Math.min(10000000, currentCoins + rewardSC);
  const logId = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'publicProfiles', uid), {
      winStreak: nextStreak,
      bestStreak: nextBest,
      totalWins: nextWins,
      totalKnockouts: nextKOs,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid), {
      slapCoins: nextCoins,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'matchLogs', logId), {
      ownerUid: uid,
      mapId,
      mode,
      won,
      knockouts,
      streakAfter: nextStreak,
      rewardSC,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  return {
    winStreak: nextStreak,
    bestStreak: nextBest,
    totalWins: nextWins,
    totalKnockouts: nextKOs,
    slapCoins: nextCoins,
    rewardSC,
  };
}

export async function searchPlayersByQuery(term: string): Promise<PublicProfileData[]> {
  const clean = term.trim();
  if (!clean) return [];
  const results = new Map<string, PublicProfileData>();
  const path = 'publicProfiles';

  try {
    // 1. Exact ID / playerCode match
    const upper = clean.toUpperCase();
    const byCodeQ = query(
      collection(db, path),
      where('isPublicProfile', '==', true),
      where('playerCode', '==', upper),
      limit(10)
    );
    const codeSnap = await getDocs(byCodeQ);
    codeSnap.forEach((d) => {
      results.set(d.id, d.data() as PublicProfileData);
    });

    // 2. Username prefix search
    const lower = clean.toLowerCase();
    const byNameQ = query(
      collection(db, path),
      where('isPublicProfile', '==', true),
      where('usernameLower', '>=', lower),
      where('usernameLower', '<=', `${lower}\uf8ff`),
      limit(12)
    );
    const nameSnap = await getDocs(byNameQ);
    nameSnap.forEach((d) => {
      results.set(d.id, d.data() as PublicProfileData);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  return Array.from(results.values());
}

export async function loadTopStreakPlayers(): Promise<PublicProfileData[]> {
  const path = 'publicProfiles';
  try {
    const q = query(
      collection(db, path),
      where('isPublicProfile', '==', true),
      orderBy('bestStreak', 'desc'),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PublicProfileData);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadFriends(uid: string): Promise<PublicProfileData[]> {
  const path = `users/${uid}/friends`;
  try {
    const q = query(collection(db, path), where('ownerUid', '==', uid), limit(30));
    const snap = await getDocs(q);
    const friendIds = snap.docs.map((d) => (d.data() as FriendRecord).friendUid);
    const profiles: PublicProfileData[] = [];
    for (const fid of friendIds) {
      const pSnap = await getDoc(doc(db, 'publicProfiles', fid));
      if (pSnap.exists()) {
        profiles.push(pSnap.data() as PublicProfileData);
      }
    }
    return profiles;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addFriend(uid: string, target: PublicProfileData): Promise<void> {
  if (uid === target.uid) return;
  const path = `users/${uid}/friends/${target.uid}`;
  try {
    await setDoc(doc(db, 'users', uid, 'friends', target.uid), {
      ownerUid: uid,
      friendUid: target.uid,
      playerCode: target.playerCode,
      username: target.username,
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeFriend(uid: string, friendUid: string): Promise<void> {
  const path = `users/${uid}/friends/${friendUid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'friends', friendUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadMatchLogs(uid: string): Promise<MatchLogEntry[]> {
  const path = `users/${uid}/matchLogs`;
  try {
    const q = query(
      collection(db, path),
      where('ownerUid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(12)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MatchLogEntry, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no válido.'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Error procesando el lienzo.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function getCosmeticById(id: string): CosmeticItem | undefined {
  return COSMETIC_CATALOG.find((c) => c.id === id);
}

export async function loadClaimedChallenges(uid: string): Promise<string[]> {
  const path = `users/${uid}/purchases`;
  try {
    const q = query(collection(db, path), where('ownerUid', '==', uid), limit(100));
    const snap = await getDocs(q);
    const claimed: string[] = [];
    snap.docs.forEach((d) => {
      if (d.id.startsWith('chal_')) {
        claimed.push(d.id.slice(5));
      }
    });
    return claimed;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function claimChallengeReward(
  uid: string,
  challenge: ChallengeDefinition,
  currentCoins: number
): Promise<number> {
  const newCoins = Math.min(10000000, currentCoins + challenge.rewardSC);
  const claimDocId = `chal_${challenge.id}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      slapCoins: newCoins,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'purchases', claimDocId), {
      ownerUid: uid,
      itemId: claimDocId,
      itemType: 'coin_pack',
      amountSC: challenge.rewardSC,
      priceUsd: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/purchases/${claimDocId}`);
  }

  return newCoins;
}
