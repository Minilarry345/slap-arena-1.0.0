import {
  COSMETIC_CATALOG,
  type BotDifficulty,
  type ChatMessage,
  type GameMode,
  type MapId,
  type MatchStateSnapshot,
  type PlayerInputState,
  type TeamId,
} from '../types/game';
import { containsProfanity } from '../utils/profanityFilter';
import {
  buildSnapshot,
  makeCode,
  prepareMatchStart,
  stepRoomPhysics,
  type RoomStateCore,
} from './roomPhysics';

export interface LocalEngineCallbacks {
  onMatchState: (snap: MatchStateSnapshot) => void;
  onChatMessage: (msg: ChatMessage) => void;
  onChatError: (err: string) => void;
  onRoomError: (err: string) => void;
}

export class LocalMatchEngine {
  private room: RoomStateCore | null = null;
  private localPlayerId = '';
  private timer: number | null = null;
  private callbacks: LocalEngineCallbacks;

  constructor(callbacks: LocalEngineCallbacks) {
    this.callbacks = callbacks;
  }

  public createRoom(p: {
    name?: string;
    mapId?: MapId;
    mode?: GameMode;
    maxPlayers?: number;
    fillWithBots?: boolean;
    autoStart?: boolean;
    botDifficulty?: BotDifficulty;
    playerId: string;
    username?: string;
    playerCode?: string;
    loadout?: { suit: string; hat: string; accessory: string; frame: string };
    winStreak?: number;
    photoData?: string;
  }): void {
    this.stopLoop();
    const roomId = `local_${Date.now().toString(36)}`;
    const code = makeCode();
    const mode: GameMode = p.mode || 'competitivo';
    const mapId: MapId = p.mapId || 'volcan';
    const maxPlayers = Math.max(4, Math.min(8, Number(p.maxPlayers) || 6));
    const playerId = p.playerId;
    this.localPlayerId = playerId;

    const room: RoomStateCore = {
      id: roomId,
      code,
      name: String(p.name || `Arena ${code}`).slice(0, 32),
      mapId,
      mode,
      maxPlayers,
      fillWithBots: p.fillWithBots !== false,
      botDifficulty: p.botDifficulty || 'normal',
      status: 'waiting',
      hostId: playerId,
      hostName: String(p.username || 'Jugador').slice(0, 24),
      timeRemaining: mode === 'infinito' || mode === 'practica' ? -1 : 180,
      elapsed: 0,
      actors: new Map(),
      events: [],
      winnerIds: [],
      winnerTeam: 'none',
      finishReason: '',
      chatHistory: [],
      createdAt: Date.now(),
    };

    const team: TeamId = mode === 'equipos' ? 'red' : 'none';
    room.actors.set(playerId, {
      id: playerId,
      username: String(p.username || 'Jugador').slice(0, 24),
      playerCode: String(p.playerCode || 'LOCAL'),
      isBot: false,
      team,
      x: 0,
      y: 1.5,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      alive: true,
      grounded: false,
      knockouts: 0,
      slapCooldown: 0,
      slapAnim: 0,
      dodgeCooldown: 0,
      dodgeTimer: 0,
      hitFlash: 0,
      lastHitBy: null,
      lastHitTime: 0,
      respawnTimer: 0,
      loadout: p.loadout || {
        suit: 'suit_classic',
        hat: 'hat_none',
        accessory: 'acc_none',
        frame: 'frame_none',
      },
      winStreak: Number(p.winStreak) || 0,
      photoData: p.photoData || '',
      activeStickerId: null,
      activeStickerTimer: 0,
      input: { moveX: 0, moveZ: 0, jump: false, slap: false, dodge: false },
      botDifficulty: 'normal',
      botThinkTimer: 0,
      botTargetId: null,
      botStrafeDir: 1,
    });

    this.room = room;
    if (mode === 'practica' || p.autoStart) {
      this.startMatch();
    } else {
      this.callbacks.onMatchState(buildSnapshot(room));
    }
  }

  public startMatch(): void {
    if (!this.room || this.room.status === 'playing') return;
    prepareMatchStart(this.room);
    this.callbacks.onMatchState(buildSnapshot(this.room));
    this.startLoop();
  }

  public switchTeam(): void {
    if (!this.room || this.room.status !== 'waiting' || this.room.mode !== 'equipos') return;
    const actor = this.room.actors.get(this.localPlayerId);
    if (!actor) return;
    actor.team = actor.team === 'red' ? 'blue' : 'red';
    this.callbacks.onMatchState(buildSnapshot(this.room));
  }

  public sendInput(inp: PlayerInputState): void {
    if (!this.room || this.room.status !== 'playing') return;
    const actor = this.room.actors.get(this.localPlayerId);
    if (!actor) return;
    if (typeof inp.moveX === 'number') {
      actor.input.moveX = Math.max(-1, Math.min(1, inp.moveX || 0));
    }
    if (typeof inp.moveZ === 'number') {
      actor.input.moveZ = Math.max(-1, Math.min(1, inp.moveZ || 0));
    }
    if (actor.alive) {
      if (inp.jump) actor.input.jump = true;
      if (inp.slap) actor.input.slap = true;
      if (inp.dodge) actor.input.dodge = true;
    }
  }

  public sendSticker(stickerId: string): void {
    if (!this.room || this.room.status !== 'playing') return;
    const actor = this.room.actors.get(this.localPlayerId);
    if (!actor || !actor.alive) return;
    const valid = COSMETIC_CATALOG.find((c) => c.id === stickerId && c.category === 'sticker');
    if (!valid) return;
    actor.activeStickerId = valid.id;
    actor.activeStickerTimer = 3.2;
    this.callbacks.onMatchState(buildSnapshot(this.room));
  }

  public sendChat(p: {
    text: string;
    channel: 'global' | 'sala';
    senderId: string;
    username: string;
  }): void {
    const text = String(p.text || '').trim().slice(0, 240);
    if (!text) return;
    if (containsProfanity(text)) {
      this.callbacks.onChatError('No se permiten malas palabras en el chat.');
      return;
    }
    const channel: 'global' | 'sala' = p.channel === 'sala' && this.room ? 'sala' : 'global';
    const message: ChatMessage = {
      id: `lmsg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: p.senderId,
      username: String(p.username || 'Jugador').slice(0, 24) || 'Jugador',
      text,
      channel,
      roomId: channel === 'sala' && this.room ? this.room.id : undefined,
      createdAt: Date.now(),
    };
    this.callbacks.onChatMessage(message);
  }

  public leaveRoom(): void {
    this.stopLoop();
    this.room = null;
  }

  private startLoop(): void {
    this.stopLoop();
    const TICK_DT = 1 / 30;
    this.timer = window.setInterval(() => {
      if (!this.room || this.room.status !== 'playing') return;
      stepRoomPhysics(this.room, TICK_DT);
      this.callbacks.onMatchState(buildSnapshot(this.room));
      if (this.room.status !== 'playing') {
        this.stopLoop();
      }
    }, 33);
  }

  private stopLoop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }
}
