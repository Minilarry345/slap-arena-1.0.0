import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  COSMETIC_CATALOG,
  type BotDifficulty,
  type ChatMessage,
  type GameMode,
  type MapId,
  type RoomSummary,
  type TeamId,
} from './src/types/game.ts';
import {
  buildRoomSummary,
  buildSnapshot,
  makeCode,
  prepareMatchStart,
  stepRoomPhysics,
  type RoomStateCore,
} from './src/engine/roomPhysics.ts';
import { containsProfanity } from './src/utils/profanityFilter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface RoomInternal extends RoomStateCore {
  clients: Map<string, WebSocket>;
}

const rooms = new Map<string, RoomInternal>();
const socketToClient = new Map<WebSocket, { clientId: string; roomId: string | null }>();
const globalChatHistory: ChatMessage[] = [];

function getRoomSummaries(): RoomSummary[] {
  const list: RoomSummary[] = [];
  for (const room of rooms.values()) {
    if (room.mode === 'practica') continue;
    if (room.status === 'finished') continue;
    list.push(buildRoomSummary(room));
  }
  return list;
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
  prepareMatchStart(room);
  broadcastRoom(room, 'match:state', buildSnapshot(room));
  broadcastRoomList();
}

async function main() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/download-html', (_req, res) => {
    const distHtml = path.resolve(__dirname, 'dist', 'index.html');
    const sendHtml = () => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="SlapRoyale-3D.html"');
      res.sendFile(distHtml);
    };

    if (fs.existsSync(distHtml)) {
      sendHtml();
      return;
    }

    execFile('npm', ['run', 'build'], { cwd: __dirname }, (err) => {
      if (err || !fs.existsSync(distHtml)) {
        res.status(500).json({ error: 'No se pudo generar el archivo HTML.' });
        return;
      }
      sendHtml();
    });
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
