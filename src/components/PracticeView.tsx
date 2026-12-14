import { useState } from 'react';
import { Bot, Play } from 'lucide-react';
import { MAP_CONFIGS, type BotDifficulty, type MapId } from '../types/game';
import { MAP_ARTWORK } from './MapArtwork';

interface PracticeViewProps {
  onLaunchPractice: (mapId: MapId, botCount: number, difficulty: BotDifficulty) => void;
}

export function PracticeView({ onLaunchPractice }: PracticeViewProps) {
  const [mapId, setMapId] = useState<MapId>('volcan');
  const [botCount, setBotCount] = useState(5);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('normal');

  const maps = Object.values(MAP_CONFIGS);

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-amber-400">Entrenamiento libre</p>
          <h1 className="text-3xl font-bold text-white mt-0.5">Centro de Práctica contra Bots IA</h1>
          <p className="text-sm text-slate-300 mt-1">
            Perfecciona tu bofetada (Clic Izquierdo) y tu esquive (Q) contra bots inteligentes con reaparición automática y sin riesgo para tu racha.
          </p>
        </div>

        <button
          onClick={() => onLaunchPractice(mapId, botCount, difficulty)}
          className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors inline-flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Iniciar Práctica</span>
        </button>
      </div>

      {/* Map Selection */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-white">1. Selecciona el Mapa</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {maps.map((m) => {
            const active = mapId === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setMapId(m.id)}
                className={`text-left rounded-2xl overflow-hidden border transition-colors cursor-pointer bg-[#131722] ${
                  active ? 'border-amber-500' : 'border-white/10 hover:border-white/25'
                }`}
              >
                <div className="h-32 w-full relative bg-slate-900">
                  <img
                    src={MAP_ARTWORK[m.id]}
                    alt={m.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#131722] via-transparent to-transparent" />
                </div>
                <div className="p-4 space-y-1">
                  <div className="font-bold text-white">{m.name}</div>
                  <div className="text-xs text-slate-400">{m.hazardLabel}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bot Config & PC Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-[#131722] border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-amber-400" />
            <h2 className="text-base font-bold text-white">2. Configuración de Bots IA</h2>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-300">Cantidad de Bots IA</span>
              <span className="font-mono tabular-nums font-bold text-amber-400">
                {botCount} bots ({botCount + 1} en arena)
              </span>
            </div>
            <input
              type="range"
              min={3}
              max={7}
              value={botCount}
              onChange={(e) => setBotCount(Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
            <div className="flex justify-between text-xs text-slate-500 font-mono tabular-nums">
              <span>3 bots (4 total)</span>
              <span>7 bots (8 total)</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-sm text-slate-300">Nivel de IA</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'facil', label: 'Fácil' },
                  { id: 'normal', label: 'Normal' },
                  { id: 'dificil', label: 'Difícil' },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  onClick={() => setDifficulty(d.id)}
                  className={`py-2.5 px-3 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                    difficulty === d.id
                      ? 'bg-amber-500 text-slate-950 border-amber-500'
                      : 'bg-[#0B0D12] text-slate-300 border-white/10 hover:border-white/25'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 bg-[#131722] border border-white/10 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-white">Controles en Teclado PC</h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="p-3.5 rounded-xl bg-[#0B0D12] border border-white/10">
              <div className="font-mono font-bold text-amber-400">W A S D / Flechas</div>
              <div className="text-slate-300 mt-0.5">Moverse por la plataforma</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0B0D12] border border-white/10">
              <div className="font-mono font-bold text-amber-400">Espacio</div>
              <div className="text-slate-300 mt-0.5">Saltar obstáculos</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0B0D12] border border-white/10">
              <div className="font-mono font-bold text-amber-400">Clic Izquierdo</div>
              <div className="text-slate-300 mt-0.5">Abofetear y empujar</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0B0D12] border border-white/10">
              <div className="font-mono font-bold text-amber-400">Tecla Q</div>
              <div className="text-slate-300 mt-0.5">Esquivar con impulso</div>
            </div>
          </div>
          <p className="text-xs text-slate-400">
            Consejo: Mantén pulsado el Clic Derecho y arrastra para girar la cámara alrededor de la plataforma.
          </p>
        </div>
      </div>
    </div>
  );
}
