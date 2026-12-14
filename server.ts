import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  COSMETIC_CATALOG,
  MAP_CONFIGS,
  type BotDifficulty,
  type ChatMessage,
  type GameMode,
  type LobbyPlayerInfo,
  type MapId,
  type MatchStateSnapshot,
  type PlayerInputState,
  type PlayerLoadout,
  type RoomSummary,
  type SlapEvent,
  type TeamId,
} from './src/types/game.ts';
import { containsProfanity } from './src/utils/profanityFilter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BOT_NAMES = [
  'KragVolcán',
  'SombraQ',
  'Glaciar99',
  'TitánRex',
  'OrbitX',
  'MazaJade',
  'Relámpago',
  'Valkiria3D',
];

const BOT_SUITS = ['suit_classic', 'suit_magma', 'suit_glacier', 'suit_jade', 'suit_royal', 'suit_astro'];
const BOT_HATS = ['hat_none', 'hat_bandana', 'hat_beanie', 'hat_viking', 'hat_astro', 'hat_crown'];
const BOT_ACCS = ['acc_none', 'acc_shades', 'acc_glove', 'acc_cape', 'acc_jetpack'];

interface ActorInternal {
  id: string;
  username: string;
  playerCode: string;
  isBot: boolean;
  team: TeamId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  alive: boolean;
  grounded: boolean;
  knockouts: number;
  slapCooldown: number;
  slapAnim: number;
  dodgeCooldown: number;
  dodgeTimer: number;
  hitFlash: number;
  lastHitBy: string | null;
  lastHitTime: number;
  respawnTimer: number;
  loadout: PlayerLoadout;
  winStreak: number;
  photoData?: string;
  activeStickerId: string | null;
  activeStickerTimer: number;
  input: PlayerInputState;
  botDifficulty: BotDifficulty;
  botThinkTimer: number;
  botTargetId: string | null;
  botStrafeDir: number;
}

interface RoomInternal {
  id: string;
  code: string;
  name: string;
  mapId: MapId;
  mode: GameMode;
  maxPlayers: number;
  fillWithBots: boolean;
  botDifficulty: BotDifficulty;
  status: 'waiting' | 'playing' | 'finished';
  hostId: string;
  hostName: string;
  timeRemaining: number;
  elapsed: number;
  actors: Map<string, ActorInternal>;
  clients: Map<string, WebSocket>;
  events: SlapEvent[];
  winnerIds: string[];
  winnerTeam: TeamId;
  finishReason: string;
  chatHistory: ChatMessage[];
  createdAt: number;
}

const rooms = new Map<string, RoomInternal>();
const socketToClient = new Map<WebSocket, { clientId: string; roomId: string | null }>();
const globalChatHistory: ChatMessage[] = [];

function makeCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function getGroundHeight(mapId: MapId, x: number, z: number): number | null {
  const cfg = MAP_CONFIGS[mapId];
  if (cfg.shape === 'circle') {
    const r = Math.hypot(x, z);
    if (r > cfg.radius) return null;
  } else if (cfg.shape === 'square') {
    const limit = cfg.radius * 0.88;
    if (Math.abs(x) > limit || Math.abs(z) > limit) return null;
  } else if (cfg.shape === 'hex') {
    const ax = Math.abs(x);
    const az = Math.abs(z);
    const hexDist = Math.max(az, ax * 0.866025 + az * 0.5);
    if (hexDist > cfg.radius * 0.92) return null;
  }

  if (cfg.centerDais && Math.hypot(x, z) <= cfg.centerDais.radius) {
    return cfg.centerDais.height;
  }
  return 0;
}

function getSpawnPoint(
  index: number,
  total: number,
  team: TeamId,
  mapId: MapId
): { x: number; z: number; yaw: number } {
  const cfg = MAP_CONFIGS[mapId];
  const spawnR = Math.min(cfg.radius * 0.62, 8.5);
  let angle = (index / Math.max(1, total)) * Math.PI * 2;
  if (team === 'red') {
    angle = Math.PI + ((index % 4) - 1.5) * 0.45;
  } else if (team === 'blue') {
    angle = ((index % 4) - 1.5) * 0.45;
  }
  let x = Math.cos(angle) * spawnR;
  let z = Math.sin(angle) * spawnR;

  // Push spawn point clear of any arena pillar obstacles
  for (const obs of cfg.obstacles) {
    const dx = x - obs.x;
    const dz = z - obs.z;
    const dist = Math.hypot(dx, dz);
    const safeDist = obs.radius + 1.25;
    if (dist < safeDist) {
      const nx = dist > 0.001 ? dx / dist : -Math.cos(angle);
      const nz = dist > 0.001 ? dz / dist : -Math.sin(angle);
      x = obs.x + nx * safeDist;
      z = obs.z + nz * safeDist;
    }
  }

  const yaw = Math.atan2(-x, -z);
  return { x, z, yaw };
}

function createBotActor(index: number, team: TeamId, difficulty: BotDifficulty, mapId: MapId, total: number): ActorInternal {
  const sp = getSpawnPoint(index, total, team, mapId);
  return {
    id: `bot_${index}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    username: BOT_NAMES[index % BOT_NAMES.length],
    playerCode: `BOT-${100 + index}`,
    isBot: true,
    team,
    x: sp.x,
    y: 1.5,
    z: sp.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: sp.yaw,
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
    loadout: {
      suit: BOT_SUITS[index % BOT_SUITS.length],
      hat: BOT_HATS[(index + 1) % BOT_HATS.length],
      accessory: BOT_ACCS[index % BOT_ACCS.length],
      frame: 'frame_none',
    },
    winStreak: 0,
    activeStickerId: null,
    activeStickerTimer: 0,
    input: { moveX: 0, moveZ: 0, jump: false, slap: false, dodge: false },
    botDifficulty: difficulty,
    botThinkTimer: 0,
    botTargetId: null,
    botStrafeDir: index % 2 === 0 ? 1 : -1,
  };
}

function getRoomSummaries(): RoomSummary[] {
  const list: RoomSummary[] = [];
  for (const room of rooms.values()) {
    if (room.mode === 'practica') continue; // Practice rooms are private
    if (room.status === 'finished') continue;
    list.push({
      id: room.id,
      code: room.code,
      name: room.name,
      mapId: room.mapId,
      mode: room.mode,
      maxPlayers: room.maxPlayers,
      playerCount: Array.from(room.actors.values()).filter((a) => !a.isBot).length,
      fillWithBots: room.fillWithBots,
      status: room.status,
      hostName: room.hostName,
    });
  }
  return list;
}

function buildSnapshot(room: RoomInternal): MatchStateSnapshot {
  const actorsList = Array.from(room.actors.values());
  const lobbyPlayers: LobbyPlayerInfo[] = actorsList.map((a) => ({
    id: a.id,
    username: a.username,
    playerCode: a.playerCode,
    isBot: a.isBot,
    team: a.team,
    loadout: a.loadout,
    winStreak: a.winStreak,
    photoData: a.photoData,
  }));

  return {
    roomId: room.id,
    code: room.code,
    mapId: room.mapId,
    mode: room.mode,
    status: room.status,
    timeRemaining: room.timeRemaining,
    elapsed: room.elapsed,
    actors: actorsList.map((a) => ({
      id: a.id,
      username: a.username,
      isBot: a.isBot,
      team: a.team,
      x: Number(a.x.toFixed(3)),
      y: Number(a.y.toFixed(3)),
      z: Number(a.z.toFixed(3)),
      vx: Number(a.vx.toFixed(2)),
      vy: Number(a.vy.toFixed(2)),
      vz: Number(a.vz.toFixed(2)),
      yaw: Number(a.yaw.toFixed(3)),
      alive: a.alive,
      knockouts: a.knockouts,
      slapCooldown: Number(a.slapCooldown.toFixed(2)),
      slapAnim: Number(a.slapAnim.toFixed(2)),
      dodgeCooldown: Number(a.dodgeCooldown.toFixed(2)),
      dodgeActive: a.dodgeTimer > 0,
      hitFlash: Number(a.hitFlash.toFixed(2)),
      loadout: a.loadout,
      winStreak: a.winStreak,
      activeStickerId: a.activeStickerTimer > 0 ? a.activeStickerId : null,
    })),
    lobbyPlayers,
    events: room.events.splice(0, room.events.length),
    winnerIds: room.winnerIds,
    winnerTeam: room.winnerTeam,
    finishReason: room.finishReason,
  };
}

function broadcastRoom(room: RoomInternal, type: string, payload: unknown) {
  const msg = JSON.stringify({ type, payload });
  for (const ws of room.clients.values()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(msg);
    }
  }
}

function broadcastRoomList() {
  const msg = JSON.stringify({ type: 'rooms:list', payload: getRoomSummaries() });
  for (const ws of socketToClient.keys()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(msg);
    }
  }
}

function startRoomMatch(room: RoomInternal) {
  if (room.status === 'playing') return;
  const cfg = MAP_CONFIGS[room.mapId];

  // Remove old bots before populating
  for (const [id, actor] of room.actors.entries()) {
    if (actor.isBot) room.actors.delete(id);
  }

  const humans = Array.from(room.actors.values());
  const targetTotal = Math.max(4, Math.min(8, room.maxPlayers));

  if (room.fillWithBots || room.mode === 'practica') {
    const needed = Math.max(0, targetTotal - humans.length);
    for (let i = 0; i < needed; i++) {
      let team: TeamId = 'none';
      if (room.mode === 'equipos') {
        const redCount = Array.from(room.actors.values()).filter((a) => a.team === 'red').length;
        const blueCount = Array.from(room.actors.values()).filter((a) => a.team === 'blue').length;
        team = redCount <= blueCount ? 'red' : 'blue';
      }
      const bot = createBotActor(i, team, room.botDifficulty, room.mapId, targetTotal);
      room.actors.set(bot.id, bot);
    }
  }

  // Assign spawns and reset states
  const allActors = Array.from(room.actors.values());
  allActors.forEach((actor, idx) => {
    if (room.mode === 'equipos' && actor.team === 'none') {
      actor.team = idx % 2 === 0 ? 'red' : 'blue';
    } else if (room.mode !== 'equipos') {
      actor.team = 'none';
    }
    const sp = getSpawnPoint(idx, allActors.length, actor.team, room.mapId);
    actor.x = sp.x;
    actor.y = (getGroundHeight(room.mapId, sp.x, sp.z) ?? 0) + 1.4;
    actor.z = sp.z;
    actor.vx = 0;
    actor.vy = 0;
    actor.vz = 0;
    actor.yaw = sp.yaw;
    actor.alive = true;
    actor.grounded = false;
    actor.knockouts = 0;
    actor.slapCooldown = 0;
    actor.slapAnim = 0;
    actor.dodgeCooldown = 0;
    actor.dodgeTimer = 0;
    actor.hitFlash = 0;
    actor.lastHitBy = null;
    actor.lastHitTime = 0;
    actor.respawnTimer = 0;
    actor.activeStickerId = null;
    actor.activeStickerTimer = 0;
  });

  room.status = 'playing';
  room.elapsed = 0;
  room.timeRemaining = room.mode === 'infinito' || room.mode === 'practica' ? -1 : 180;
  room.winnerIds = [];
  room.winnerTeam = 'none';
  room.finishReason = '';
  room.events = [];

  broadcastRoom(room, 'match:state', buildSnapshot(room));
  broadcastRoomList();
}

function updateBotAI(bot: ActorInternal, room: RoomInternal, dt: number) {
  if (!bot.alive) return;
  const cfg = MAP_CONFIGS[room.mapId];
  bot.botThinkTimer -= dt;

  const reactionScale = bot.botDifficulty === 'dificil' ? 1.0 : bot.botDifficulty === 'normal' ? 0.72 : 0.45;
  const distFromCenter = Math.hypot(bot.x, bot.z);

  // Stay away from edge if near danger
  if (distFromCenter > cfg.radius * 0.72) {
    const toCenterAngle = Math.atan2(-bot.x, -bot.z);
    bot.input.moveX = Math.sin(toCenterAngle);
    bot.input.moveZ = Math.cos(toCenterAngle);
    bot.input.jump = distFromCenter > cfg.radius * 0.85 && bot.grounded && Math.random() < 0.25;
    bot.input.dodge = distFromCenter > cfg.radius * 0.84 && bot.dodgeCooldown <= 0 && Math.random() < 0.15;
    bot.input.slap = false;
    return;
  }

  // Find nearest valid opponent
  let nearest: ActorInternal | null = null;
  let nearestDist = Infinity;
  for (const other of room.actors.values()) {
    if (other.id === bot.id || !other.alive) continue;
    if (room.mode === 'equipos' && other.team === bot.team) continue;
    const d = Math.hypot(other.x - bot.x, other.z - bot.z);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = other;
    }
  }

  if (!nearest) {
    bot.input.moveX = 0;
    bot.input.moveZ = 0;
    bot.input.slap = false;
    bot.input.dodge = false;
    bot.input.jump = false;
    return;
  }

  const dx = nearest.x - bot.x;
  const dz = nearest.z - bot.z;
  const len = Math.max(0.001, Math.hypot(dx, dz));
  const dirX = dx / len;
  const dirZ = dz / len;

  if (bot.botThinkTimer <= 0) {
    bot.botThinkTimer = 0.25 + Math.random() * 0.35;
    if (Math.random() < 0.25) bot.botStrafeDir *= -1;
  }

  // Approach with slight strafe
  const strafeWeight = nearestDist < 4 ? 0.35 : 0.15;
  bot.input.moveX = dirX * reactionScale + -dirZ * bot.botStrafeDir * strafeWeight;
  bot.input.moveZ = dirZ * reactionScale + dirX * bot.botStrafeDir * strafeWeight;

  // Dodge incoming slap
  if (nearest.slapAnim > 0.12 && nearestDist < 3.4 && bot.dodgeCooldown <= 0 && Math.random() < reactionScale * 0.45) {
    bot.input.dodge = true;
  } else {
    bot.input.dodge = false;
  }

  // Slap if in range
  if (nearestDist < 2.9 && bot.slapCooldown <= 0 && Math.random() < reactionScale * 0.38) {
    bot.input.slap = true;
  } else {
    bot.input.slap = false;
  }

  bot.input.jump = bot.grounded && Math.random() < 0.015;
}

function stepRoomPhysics(room: RoomInternal, dt: number) {
  if (room.status !== 'playing') return;
  const cfg = MAP_CONFIGS[room.mapId];
  room.elapsed += dt;

  if (room.timeRemaining > 0) {
    room.timeRemaining = Math.max(0, room.timeRemaining - dt);
  }

  const actors = Array.from(room.actors.values());

  // 1. Process inputs, bots, movement, slaps, dodges
  for (const actor of actors) {
    if (!actor.alive) {
      if (room.mode === 'practica') {
        actor.respawnTimer -= dt;
        if (actor.respawnTimer <= 0) {
          const sp = getSpawnPoint(Math.floor(Math.random() * 8), 8, actor.team, room.mapId);
          const groundY = getGroundHeight(room.mapId, sp.x, sp.z) ?? 0;
          actor.x = sp.x;
          actor.y = groundY;
          actor.z = sp.z;
          actor.vx = 0;
          actor.vy = 0;
          actor.vz = 0;
          actor.yaw = sp.yaw;
          actor.alive = true;
          actor.grounded = true;
          actor.lastHitBy = null;
          actor.dodgeTimer = 0;
          actor.slapAnim = 0;
          actor.hitFlash = 0;
          actor.slapCooldown = 0;
          actor.dodgeCooldown = 0;
          actor.input.jump = false;
          actor.input.slap = false;
          actor.input.dodge = false;
        }
      }
      continue;
    }

    if (actor.isBot) {
      updateBotAI(actor, room, dt);
    }

    actor.slapCooldown = Math.max(0, actor.slapCooldown - dt);
    actor.slapAnim = Math.max(0, actor.slapAnim - dt);
    actor.dodgeCooldown = Math.max(0, actor.dodgeCooldown - dt);
    actor.dodgeTimer = Math.max(0, actor.dodgeTimer - dt);
    actor.hitFlash = Math.max(0, actor.hitFlash - dt);
    if (actor.activeStickerTimer > 0) {
      actor.activeStickerTimer = Math.max(0, actor.activeStickerTimer - dt);
      if (actor.activeStickerTimer === 0) actor.activeStickerId = null;
    }

    const mx = actor.input.moveX ?? 0;
    const mz = actor.input.moveZ ?? 0;
    const mLen = Math.hypot(mx, mz);
    const normX = mLen > 1 ? mx / mLen : mx;
    const normZ = mLen > 1 ? mz / mLen : mz;

    const maxWalkSpeed = 11.7;
    if (actor.grounded) {
      const groundAccel = room.mapId === 'nieve' ? 20 : 48;
      actor.vx += normX * groundAccel * dt;
      actor.vz += normZ * groundAccel * dt;
    } else if (mLen > 0.01) {
      const curH = Math.hypot(actor.vx, actor.vz);
      const targetVx = normX * maxWalkSpeed;
      const targetVz = normZ * maxWalkSpeed;
      if (curH <= maxWalkSpeed + 0.15) {
        const steer = Math.min(1, 7.5 * dt);
        actor.vx += (targetVx - actor.vx) * steer;
        actor.vz += (targetVz - actor.vz) * steer;
      } else {
        // Preserve knockback/dodge speed magnitude while allowing light air steering
        const nextVx = actor.vx + normX * 10 * dt;
        const nextVz = actor.vz + normZ * 10 * dt;
        const nextH = Math.hypot(nextVx, nextVz);
        if (nextH > curH && nextH > 0.001) {
          actor.vx = (nextVx / nextH) * curH;
          actor.vz = (nextVz / nextH) * curH;
        } else {
          actor.vx = nextVx;
          actor.vz = nextVz;
        }
      }
    }

    if (mLen > 0.12 && actor.dodgeTimer <= 0) {
      const targetYaw = Math.atan2(normX, normZ);
      let diff = targetYaw - actor.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      actor.yaw += diff * Math.min(1, dt * 14);
    }

    // Jump
    if (actor.input.jump) {
      actor.input.jump = false;
      if (actor.grounded) {
        actor.vy = room.mapId === 'espacio' ? 10.6 : 11.4;
        actor.grounded = false;
      }
    }

    // Dodge (Q)
    if (actor.input.dodge) {
      actor.input.dodge = false;
      if (actor.dodgeCooldown <= 0) {
        actor.dodgeCooldown = 2.0;
        actor.dodgeTimer = 0.34;
        const dashX = mLen > 0.15 ? normX : Math.sin(actor.yaw);
        const dashZ = mLen > 0.15 ? normZ : Math.cos(actor.yaw);
        actor.vx = dashX * 16.5;
        actor.vz = dashZ * 16.5;
        actor.vy = Math.max(actor.vy, 2.4);
      }
    }

    // Slap (Left Click)
    if (actor.input.slap) {
      actor.input.slap = false;
      if (actor.slapCooldown <= 0) {
        actor.slapCooldown = 2.0;
        actor.slapAnim = 0.28;

      const fwdX = Math.sin(actor.yaw);
      const fwdZ = Math.cos(actor.yaw);
      let hitSomeone = false;
      let dodgedBySomeone = false;

      for (const target of actors) {
        if (target.id === actor.id || !target.alive) continue;
        if (room.mode === 'equipos' && target.team === actor.team) continue;

        const dx = target.x - actor.x;
        const dz = target.z - actor.z;
        const dy = Math.abs(target.y - actor.y);
        const dist = Math.hypot(dx, dz);

        if (dist <= 3.35 && dy <= 2.3) {
          const dirX = dist > 0.01 ? dx / dist : fwdX;
          const dirZ = dist > 0.01 ? dz / dist : fwdZ;
          const dot = dirX * fwdX + dirZ * fwdZ;

          if (dot > 0.15 || dist < 1.35) {
            if (target.dodgeTimer > 0) {
              dodgedBySomeone = true;
            } else {
              hitSomeone = true;
              const power = 11.8;
              target.vx = dirX * power;
              target.vz = dirZ * power;
              target.vy = 4.6;
              target.grounded = false;
              target.hitFlash = 0.35;
              target.lastHitBy = actor.id;
              target.lastHitTime = room.elapsed;
            }
          }
        }
      }

      room.events.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        attackerId: actor.id,
        x: actor.x + fwdX * 1.1,
        y: actor.y + 1.0,
        z: actor.z + fwdZ * 1.1,
        yaw: actor.yaw,
        hit: hitSomeone,
        dodged: dodgedBySomeone,
      });
      }
    }

    // Gravity & Friction
    actor.vy -= cfg.gravity * dt;
    const damp = actor.grounded ? Math.pow(cfg.friction, dt * 30) : Math.pow(0.985, dt * 30);
    actor.vx *= damp;
    actor.vz *= damp;

    // Cap horizontal speed unless knocked back / dodging
    const hSpeed = Math.hypot(actor.vx, actor.vz);
    if (hSpeed > 24) {
      actor.vx = (actor.vx / hSpeed) * 24;
      actor.vz = (actor.vz / hSpeed) * 24;
    }

    actor.x += actor.vx * dt;
    actor.y += actor.vy * dt;
    actor.z += actor.vz * dt;

    // Obstacle pillar collisions
    for (const obs of cfg.obstacles) {
      if (actor.y < obs.height) {
        const dx = actor.x - obs.x;
        const dz = actor.z - obs.z;
        const dist = Math.hypot(dx, dz);
        const minDist = obs.radius + 0.68;
        if (dist < minDist && dist > 0.001) {
          const nx = dx / dist;
          const nz = dz / dist;
          actor.x = obs.x + nx * minDist;
          actor.z = obs.z + nz * minDist;
          const vn = actor.vx * nx + actor.vz * nz;
          if (vn < 0) {
            actor.vx -= 1.45 * vn * nx;
            actor.vz -= 1.45 * vn * nz;
          }
        }
      }
    }

    // Platform ground collision
    const groundY = getGroundHeight(room.mapId, actor.x, actor.z);
    if (groundY !== null && actor.y <= groundY && actor.y >= groundY - 1.3 && actor.vy <= 0) {
      actor.y = groundY;
      actor.vy = 0;
      actor.grounded = true;
    } else if (groundY === null || actor.y > groundY + 0.05) {
      actor.grounded = false;
    }

    // Check ring-out fall
    if (actor.y < -6.0) {
      actor.alive = false;
      actor.respawnTimer = 0.6;
      actor.vx = 0;
      actor.vy = 0;
      actor.vz = 0;
      actor.dodgeTimer = 0;
      actor.slapAnim = 0;
      actor.hitFlash = 0;
      actor.input.moveX = 0;
      actor.input.moveZ = 0;
      actor.input.jump = false;
      actor.input.slap = false;
      actor.input.dodge = false;
      if (actor.lastHitBy && room.elapsed - actor.lastHitTime <= 7.0) {
        const killer = room.actors.get(actor.lastHitBy);
        if (killer) killer.knockouts += 1;
      }
    }
  }

  // 2. Player-to-player elastic body collisions
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < actors.length; j++) {
      const b = actors[j];
      if (!b.alive) continue;
      const dy = Math.abs(a.y - b.y);
      if (dy > 1.5) continue;

      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      const minDist = 1.32;
      if (dist < minDist && dist > 0.001) {
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = (minDist - dist) * 0.5;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const velAlongNormal = rvx * nx + rvz * nz;
        if (velAlongNormal < 0) {
          const impulse = -(1 + 0.65) * velAlongNormal * 0.5;
          a.vx -= impulse * nx;
          a.vz -= impulse * nz;
          b.vx += impulse * nx;
          b.vz += impulse * nz;
        }
      }
    }
  }

  // 3. Check win conditions (non-practice)
  if (room.mode !== 'practica') {
    const aliveActors = actors.filter((a) => a.alive);

    if (room.mode === 'equipos') {
      const redAlive = aliveActors.filter((a) => a.team === 'red');
      const blueAlive = aliveActors.filter((a) => a.team === 'blue');

      if (redAlive.length === 0 || blueAlive.length === 0) {
        room.status = 'finished';
        room.winnerTeam = redAlive.length > blueAlive.length ? 'red' : blueAlive.length > redAlive.length ? 'blue' : 'none';
        room.winnerIds = actors.filter((a) => a.team === room.winnerTeam).map((a) => a.id);
        room.finishReason =
          room.winnerTeam === 'red'
            ? 'El Equipo Rojo ha expulsado a todos los rivales.'
            : room.winnerTeam === 'blue'
              ? 'El Equipo Azul ha expulsado a todos los rivales.'
              : 'Empate técnico en la arena.';
      } else if (room.timeRemaining === 0) {
        const redKOs = actors.filter((a) => a.team === 'red').reduce((s, a) => s + a.knockouts, 0);
        const blueKOs = actors.filter((a) => a.team === 'blue').reduce((s, a) => s + a.knockouts, 0);
        room.status = 'finished';
        if (redAlive.length !== blueAlive.length) {
          room.winnerTeam = redAlive.length > blueAlive.length ? 'red' : 'blue';
        } else {
          room.winnerTeam = redKOs >= blueKOs ? 'red' : 'blue';
        }
        room.winnerIds = actors.filter((a) => a.team === room.winnerTeam).map((a) => a.id);
        room.finishReason = `Tiempo límite de 3:00 alcanzado. Victoria del Equipo ${room.winnerTeam === 'red' ? 'Rojo' : 'Azul'}.`;
      }
    } else {
      // Competitivo / Tiempo Infinito FFA
      if (aliveActors.length <= 1) {
        room.status = 'finished';
        room.winnerIds = aliveActors.map((a) => a.id);
        room.finishReason =
          aliveActors.length === 1
            ? `${aliveActors[0].username} es el último sobreviviente en la plataforma.`
            : 'Todos los jugadores cayeron de la plataforma.';
      } else if (room.mode === 'competitivo' && room.timeRemaining === 0) {
        room.status = 'finished';
        const sorted = [...aliveActors].sort((a, b) => b.knockouts - a.knockouts);
        room.winnerIds = sorted.length > 0 ? [sorted[0].id] : [];
        room.finishReason = `Tiempo límite de 3:00 alcanzado. ${sorted[0]?.username ?? 'Campeón'} lidera con más expulsiones.`;
      }
    }
  }
}

async function main() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientId = `cli_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    socketToClient.set(ws, { clientId, roomId: null });

    ws.send(
      JSON.stringify({
        type: 'welcome',
        payload: { clientId, rooms: getRoomSummaries(), chatMessages: globalChatHistory },
      })
    );

    ws.on('message', (raw) => {
      let data: { type: string; payload?: any };
      try {
        data = JSON.parse(String(raw));
      } catch {
        return;
      }

      const meta = socketToClient.get(ws);
      if (!meta) return;

      if (data.type === 'rooms:fetch') {
        ws.send(JSON.stringify({ type: 'rooms:list', payload: getRoomSummaries() }));
        return;
      }

      if (data.type === 'room:create') {
        const p = data.payload || {};
        const roomId = `room_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        const code = makeCode();
        const mode: GameMode = p.mode || 'competitivo';
        const mapId: MapId = p.mapId || 'volcan';
        const maxPlayers = Math.max(4, Math.min(8, Number(p.maxPlayers) || 6));
        const playerId = String(p.playerId || meta.clientId);
        meta.clientId = playerId;

        const room: RoomInternal = {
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
          clients: new Map(),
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
          loadout: p.loadout || { suit: 'suit_classic', hat: 'hat_none', accessory: 'acc_none', frame: 'frame_none' },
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

        room.clients.set(playerId, ws);
        meta.roomId = roomId;
        rooms.set(roomId, room);

        if (mode === 'practica' || p.autoStart) {
          startRoomMatch(room);
        } else {
          ws.send(JSON.stringify({ type: 'match:state', payload: buildSnapshot(room) }));
        }
        broadcastRoomList();
        return;
      }

      if (data.type === 'room:join') {
        const p = data.payload || {};
        const query = String(p.roomId || p.code || '').trim().toUpperCase();
        let targetRoom: RoomInternal | undefined;
        for (const r of rooms.values()) {
          if (r.id.toUpperCase() === query || r.code.toUpperCase() === query) {
            targetRoom = r;
            break;
          }
        }
        if (!targetRoom) {
          ws.send(JSON.stringify({ type: 'room:error', payload: 'Sala no encontrada.' }));
          return;
        }
        if (targetRoom.status !== 'waiting') {
          ws.send(JSON.stringify({ type: 'room:error', payload: 'La partida ya comenzó.' }));
          return;
        }
        const humanCount = Array.from(targetRoom.actors.values()).filter((a) => !a.isBot).length;
        if (humanCount >= targetRoom.maxPlayers) {
          ws.send(JSON.stringify({ type: 'room:error', payload: 'La sala está llena.' }));
          return;
        }

        const playerId = String(p.playerId || meta.clientId);
        meta.clientId = playerId;
        meta.roomId = targetRoom.id;

        const redCount = Array.from(targetRoom.actors.values()).filter((a) => a.team === 'red').length;
        const blueCount = Array.from(targetRoom.actors.values()).filter((a) => a.team === 'blue').length;
        const team: TeamId = targetRoom.mode === 'equipos' ? (redCount <= blueCount ? 'red' : 'blue') : 'none';

        targetRoom.actors.set(playerId, {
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
          loadout: p.loadout || { suit: 'suit_classic', hat: 'hat_none', accessory: 'acc_none', frame: 'frame_none' },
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

        targetRoom.clients.set(playerId, ws);
        ws.send(JSON.stringify({ type: 'chat:history', payload: targetRoom.chatHistory }));
        broadcastRoom(targetRoom, 'match:state', buildSnapshot(targetRoom));
        broadcastRoomList();
        return;
      }

      if (data.type === 'room:switch_team' && meta.roomId) {
        const room = rooms.get(meta.roomId);
        if (!room || room.status !== 'waiting' || room.mode !== 'equipos') return;
        const actor = room.actors.get(meta.clientId);
        if (!actor) return;
        actor.team = actor.team === 'red' ? 'blue' : 'red';
        broadcastRoom(room, 'match:state', buildSnapshot(room));
        return;
      }

      if (data.type === 'room:start' && meta.roomId) {
        const room = rooms.get(meta.roomId);
        if (!room) return;
        if (room.hostId === meta.clientId) {
          startRoomMatch(room);
        }
        return;
      }

      if (data.type === 'player:input' && meta.roomId) {
        const room = rooms.get(meta.roomId);
        if (!room || room.status !== 'playing') return;
        const actor = room.actors.get(meta.clientId);
        if (!actor) return;
        const inp = data.payload || {};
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
        return;
      }

      if (data.type === 'sticker:send' && meta.roomId) {
        const room = rooms.get(meta.roomId);
        if (!room || room.status !== 'playing') return;
        const actor = room.actors.get(meta.clientId);
        if (!actor || !actor.alive) return;
        const stickerId = String(data.payload?.stickerId || '');
        const validSticker = COSMETIC_CATALOG.find(
          (item) => item.id === stickerId && item.category === 'sticker'
        );
        if (!validSticker) return;
        actor.activeStickerId = validSticker.id;
        actor.activeStickerTimer = 3.2;
        broadcastRoom(room, 'match:state', buildSnapshot(room));
        return;
      }

      if (data.type === 'chat:send') {
        const p = data.payload || {};
        const text = String(p.text || '').trim().slice(0, 240);
        if (!text) return;
        if (containsProfanity(text)) {
          ws.send(
            JSON.stringify({
              type: 'chat:error',
              payload: 'No se permiten malas palabras en el chat.',
            })
          );
          return;
        }
        const username = String(p.username || 'Jugador').trim().slice(0, 24) || 'Jugador';
        const senderId = String(p.senderId || meta.clientId);
        const requestedChannel = p.channel === 'sala' ? 'sala' : 'global';
        const room = meta.roomId ? rooms.get(meta.roomId) : undefined;
        const channel: 'global' | 'sala' = requestedChannel === 'sala' && room ? 'sala' : 'global';

        const message: ChatMessage = {
          id: `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          senderId,
          username,
          text,
          channel,
          roomId: channel === 'sala' && room ? room.id : undefined,
          createdAt: Date.now(),
        };

        if (channel === 'sala' && room) {
          room.chatHistory.push(message);
          if (room.chatHistory.length > 80) room.chatHistory.shift();
          broadcastRoom(room, 'chat:message', message);
        } else {
          globalChatHistory.push(message);
          if (globalChatHistory.length > 80) globalChatHistory.shift();
          const encoded = JSON.stringify({ type: 'chat:message', payload: message });
          for (const clientWs of socketToClient.keys()) {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(encoded);
            }
          }
        }
        return;
      }

      if (data.type === 'room:leave' && meta.roomId) {
        leaveRoom(ws, meta);
        return;
      }
    });

    ws.on('close', () => {
      const meta = socketToClient.get(ws);
      if (meta) {
        leaveRoom(ws, meta);
        socketToClient.delete(ws);
      }
    });
  });

  function leaveRoom(_ws: WebSocket, meta: { clientId: string; roomId: string | null }) {
    if (!meta.roomId) return;
    const room = rooms.get(meta.roomId);
    meta.roomId = null;
    if (!room) return;

    room.clients.delete(meta.clientId);
    const actor = room.actors.get(meta.clientId);
    if (room.status === 'waiting') {
      room.actors.delete(meta.clientId);
    } else if (actor) {
      actor.alive = false;
    }

    if (room.clients.size === 0) {
      rooms.delete(room.id);
    } else {
      if (room.hostId === meta.clientId) {
        const nextClient = room.clients.keys().next().value;
        if (nextClient) room.hostId = nextClient;
      }
      broadcastRoom(room, 'match:state', buildSnapshot(room));
    }
    broadcastRoomList();
  }

  // 30Hz physics + broadcast loop
  const TICK_DT = 1 / 30;
  setInterval(() => {
    for (const room of rooms.values()) {
      if (room.status === 'playing') {
        stepRoomPhysics(room, TICK_DT);
        broadcastRoom(room, 'match:state', buildSnapshot(room));
      }
    }
  }, 33);

  // Vite dev middleware or production static files
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SlapRoyale 3D server running on port ${PORT}`);
  });
}

main().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
