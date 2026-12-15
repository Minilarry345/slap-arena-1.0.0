import {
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
} from '../types/game';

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

export interface ActorInternal {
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

export interface RoomStateCore {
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
  events: SlapEvent[];
  winnerIds: string[];
  winnerTeam: TeamId;
  finishReason: string;
  chatHistory: ChatMessage[];
  createdAt: number;
}

export function makeCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getGroundHeight(mapId: MapId, x: number, z: number): number | null {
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

export function getSpawnPoint(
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

export function createBotActor(
  index: number,
  team: TeamId,
  difficulty: BotDifficulty,
  mapId: MapId,
  total: number
): ActorInternal {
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

export function buildRoomSummary(room: RoomStateCore): RoomSummary {
  return {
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
  };
}

export function buildSnapshot(room: RoomStateCore): MatchStateSnapshot {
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

export function prepareMatchStart(room: RoomStateCore): void {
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
}

function updateBotAI(bot: ActorInternal, room: RoomStateCore, dt: number) {
  if (!bot.alive) return;
  const cfg = MAP_CONFIGS[room.mapId];
  bot.botThinkTimer -= dt;

  const reactionScale = bot.botDifficulty === 'dificil' ? 1.0 : bot.botDifficulty === 'normal' ? 0.72 : 0.45;
  const distFromCenter = Math.hypot(bot.x, bot.z);

  if (distFromCenter > cfg.radius * 0.72) {
    const toCenterAngle = Math.atan2(-bot.x, -bot.z);
    bot.input.moveX = Math.sin(toCenterAngle);
    bot.input.moveZ = Math.cos(toCenterAngle);
    bot.input.jump = distFromCenter > cfg.radius * 0.85 && bot.grounded && Math.random() < 0.25;
    bot.input.dodge = distFromCenter > cfg.radius * 0.84 && bot.dodgeCooldown <= 0 && Math.random() < 0.15;
    bot.input.slap = false;
    return;
  }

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

  const strafeWeight = nearestDist < 4 ? 0.35 : 0.15;
  bot.input.moveX = dirX * reactionScale + -dirZ * bot.botStrafeDir * strafeWeight;
  bot.input.moveZ = dirZ * reactionScale + dirX * bot.botStrafeDir * strafeWeight;

  if (nearest.slapAnim > 0.12 && nearestDist < 3.4 && bot.dodgeCooldown <= 0 && Math.random() < reactionScale * 0.45) {
    bot.input.dodge = true;
  } else {
    bot.input.dodge = false;
  }

  if (nearestDist < 2.9 && bot.slapCooldown <= 0 && Math.random() < reactionScale * 0.38) {
    bot.input.slap = true;
  } else {
    bot.input.slap = false;
  }

  bot.input.jump = bot.grounded && Math.random() < 0.015;
}

export function stepRoomPhysics(room: RoomStateCore, dt: number): void {
  if (room.status !== 'playing') return;
  const cfg = MAP_CONFIGS[room.mapId];
  room.elapsed += dt;

  if (room.timeRemaining > 0) {
    room.timeRemaining = Math.max(0, room.timeRemaining - dt);
  }

  const actors = Array.from(room.actors.values());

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

    if (actor.input.jump) {
      actor.input.jump = false;
      if (actor.grounded) {
        actor.vy = room.mapId === 'espacio' ? 10.6 : 11.4;
        actor.grounded = false;
      }
    }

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

    actor.vy -= cfg.gravity * dt;
    const damp = actor.grounded ? Math.pow(cfg.friction, dt * 30) : Math.pow(0.985, dt * 30);
    actor.vx *= damp;
    actor.vz *= damp;

    const hSpeed = Math.hypot(actor.vx, actor.vz);
    if (hSpeed > 24) {
      actor.vx = (actor.vx / hSpeed) * 24;
      actor.vz = (actor.vz / hSpeed) * 24;
    }

    actor.x += actor.vx * dt;
    actor.y += actor.vy * dt;
    actor.z += actor.vz * dt;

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

    const groundY = getGroundHeight(room.mapId, actor.x, actor.z);
    if (groundY !== null && actor.y <= groundY && actor.y >= groundY - 1.3 && actor.vy <= 0) {
      actor.y = groundY;
      actor.vy = 0;
      actor.grounded = true;
    } else if (groundY === null || actor.y > groundY + 0.05) {
      actor.grounded = false;
    }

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
