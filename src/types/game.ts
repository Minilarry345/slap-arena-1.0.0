export type MapId = 'volcan' | 'ruinas' | 'nieve' | 'espacio';
export type GameMode = 'equipos' | 'competitivo' | 'infinito' | 'practica';
export type BotDifficulty = 'facil' | 'normal' | 'dificil';
export type TeamId = 'red' | 'blue' | 'none';

export interface MapConfig {
  id: MapId;
  name: string;
  subtitle: string;
  radius: number;
  shape: 'circle' | 'square' | 'hex';
  gravity: number;
  friction: number;
  accentColor: string;
  hazardLabel: string;
  obstacles: Array<{ x: number; z: number; radius: number; height: number }>;
  centerDais?: { radius: number; height: number };
}

export const MAP_CONFIGS: Record<MapId, MapConfig> = {
  volcan: {
    id: 'volcan',
    name: 'Caldera Volcánica',
    subtitle: 'Plataforma de obsidiana sobre magma ardiente',
    radius: 15,
    shape: 'circle',
    gravity: 26,
    friction: 0.88,
    accentColor: '#F97316',
    hazardLabel: 'Lava fundida bajo el borde',
    obstacles: [
      { x: 8.5, z: 8.5, radius: 1.15, height: 3.2 },
      { x: -8.5, z: 8.5, radius: 1.15, height: 3.2 },
      { x: 8.5, z: -8.5, radius: 1.15, height: 3.2 },
      { x: -8.5, z: -8.5, radius: 1.15, height: 3.2 },
    ],
  },
  ruinas: {
    id: 'ruinas',
    name: 'Ruinas del Templo',
    subtitle: 'Santuario ancestral suspendido sobre la selva',
    radius: 14.5,
    shape: 'square',
    gravity: 26,
    friction: 0.88,
    accentColor: '#10B981',
    hazardLabel: 'Abismo de niebla milenaria',
    obstacles: [
      { x: 9.2, z: 9.2, radius: 1.05, height: 3.8 },
      { x: -9.2, z: 9.2, radius: 1.05, height: 3.8 },
      { x: 9.2, z: -9.2, radius: 1.05, height: 3.8 },
      { x: -9.2, z: -9.2, radius: 1.05, height: 3.8 },
    ],
    centerDais: { radius: 4.2, height: 0.55 },
  },
  nieve: {
    id: 'nieve',
    name: 'Cumbre Glacial',
    subtitle: 'Hielo resbaladizo con mayor deslizamiento al impacto',
    radius: 15.5,
    shape: 'circle',
    gravity: 26,
    friction: 0.952,
    accentColor: '#38BDF8',
    hazardLabel: 'Fricción baja en pista helada',
    obstacles: [
      { x: 0, z: 9.5, radius: 1.2, height: 3.0 },
      { x: 8.2, z: -4.8, radius: 1.2, height: 3.0 },
      { x: -8.2, z: -4.8, radius: 1.2, height: 3.0 },
    ],
  },
  espacio: {
    id: 'espacio',
    name: 'Estación Orbital',
    subtitle: 'Cubierta de titanio con gravedad reducida en órbita',
    radius: 15.2,
    shape: 'hex',
    gravity: 18.2,
    friction: 0.9,
    accentColor: '#A855F7',
    hazardLabel: 'Gravedad orbital 0.70x',
    obstacles: [
      { x: 7.5, z: 0, radius: 1.0, height: 3.4 },
      { x: -7.5, z: 0, radius: 1.0, height: 3.4 },
    ],
  },
};

export type CosmeticCategory = 'suit' | 'hat' | 'accessory' | 'frame' | 'sticker';

export interface CosmeticItem {
  id: string;
  category: CosmeticCategory;
  name: string;
  description: string;
  priceSC: number;
  primaryColor: string;
  secondaryColor: string;
  rarity: 'Inicial' | 'Raro' | 'Épico' | 'Legendario';
  stickerSymbol?: string;
  stickerLabel?: string;
}

export const COSMETIC_CATALOG: CosmeticItem[] = [
  // Suits
  {
    id: 'suit_classic',
    category: 'suit',
    name: 'Titán Clásico',
    description: 'Armadura deportiva estándar de la liga SlapRoyale.',
    priceSC: 0,
    primaryColor: '#3B82F6',
    secondaryColor: '#1E293B',
    rarity: 'Inicial',
  },
  {
    id: 'suit_magma',
    category: 'suit',
    name: 'Forja Volcánica',
    description: 'Placas de basalto con vetas incandescentes.',
    priceSC: 450,
    primaryColor: '#EA580C',
    secondaryColor: '#1C1917',
    rarity: 'Raro',
  },
  {
    id: 'suit_glacier',
    category: 'suit',
    name: 'Centinela Ártico',
    description: 'Tejido térmico glacial con hombreras de cromo.',
    priceSC: 500,
    primaryColor: '#0EA5E9',
    secondaryColor: '#E2E8F0',
    rarity: 'Raro',
  },
  {
    id: 'suit_jade',
    category: 'suit',
    name: 'Guardián del Templo',
    description: 'Túnica de jade tallado con ribetes dorados.',
    priceSC: 700,
    primaryColor: '#10B981',
    secondaryColor: '#F59E0B',
    rarity: 'Épico',
  },
  {
    id: 'suit_royal',
    category: 'suit',
    name: 'Soberano Dorado',
    description: 'Traje ceremonial de campeón invicto.',
    priceSC: 1400,
    primaryColor: '#F59E0B',
    secondaryColor: '#1E1B4B',
    rarity: 'Legendario',
  },
  {
    id: 'suit_astro',
    category: 'suit',
    name: 'Cosmonauta Alpha',
    description: 'Traje presurizado para combate en baja gravedad.',
    priceSC: 900,
    primaryColor: '#F8FAFC',
    secondaryColor: '#6366F1',
    rarity: 'Épico',
  },

  // Hats
  {
    id: 'hat_none',
    category: 'hat',
    name: 'Sin Gorro',
    description: 'Estilo limpio sin casco ni gorro.',
    priceSC: 0,
    primaryColor: '#64748B',
    secondaryColor: '#334155',
    rarity: 'Inicial',
  },
  {
    id: 'hat_bandana',
    category: 'hat',
    name: 'Cinta Marcial',
    description: 'Cinta roja de combate con nudo trasero.',
    priceSC: 250,
    primaryColor: '#EF4444',
    secondaryColor: '#991B1B',
    rarity: 'Raro',
  },
  {
    id: 'hat_beanie',
    category: 'hat',
    name: 'Gorro Polar',
    description: 'Gorro tejido de montaña con pompón.',
    priceSC: 300,
    primaryColor: '#38BDF8',
    secondaryColor: '#F8FAFC',
    rarity: 'Raro',
  },
  {
    id: 'hat_viking',
    category: 'hat',
    name: 'Yelmo de Cuernos',
    description: 'Casco de acero forjado con cuernos dobles.',
    priceSC: 650,
    primaryColor: '#94A3B8',
    secondaryColor: '#FDE68A',
    rarity: 'Épico',
  },
  {
    id: 'hat_astro',
    category: 'hat',
    name: 'Casco Espacial',
    description: 'Visera polarizada dorada de órbita baja.',
    priceSC: 800,
    primaryColor: '#E2E8F0',
    secondaryColor: '#F59E0B',
    rarity: 'Épico',
  },
  {
    id: 'hat_crown',
    category: 'hat',
    name: 'Corona Imperial',
    description: 'Corona de oro macizo para reyes de la racha.',
    priceSC: 1600,
    primaryColor: '#FBBF24',
    secondaryColor: '#DC2626',
    rarity: 'Legendario',
  },

  // Accessories
  {
    id: 'acc_none',
    category: 'accessory',
    name: 'Sin Accesorio',
    description: 'Equipamiento ligero sin accesorios extra.',
    priceSC: 0,
    primaryColor: '#64748B',
    secondaryColor: '#334155',
    rarity: 'Inicial',
  },
  {
    id: 'acc_shades',
    category: 'accessory',
    name: 'Lentes Tácticos',
    description: 'Visor oscuro de alta velocidad.',
    priceSC: 280,
    primaryColor: '#0F172A',
    secondaryColor: '#F59E0B',
    rarity: 'Raro',
  },
  {
    id: 'acc_glove',
    category: 'accessory',
    name: 'Guantelete Dorado',
    description: 'Guante reforzado en la mano de bofetada.',
    priceSC: 550,
    primaryColor: '#F59E0B',
    secondaryColor: '#78350F',
    rarity: 'Épico',
  },
  {
    id: 'acc_cape',
    category: 'accessory',
    name: 'Capa de Campeón',
    description: 'Capa ondeante de batalla sobre los hombros.',
    priceSC: 750,
    primaryColor: '#DC2626',
    secondaryColor: '#FBBF24',
    rarity: 'Épico',
  },
  {
    id: 'acc_jetpack',
    category: 'accessory',
    name: 'Propulsor Orbital',
    description: 'Mochila propulsora doble con toberas luminosas.',
    priceSC: 1200,
    primaryColor: '#475569',
    secondaryColor: '#38BDF8',
    rarity: 'Legendario',
  },
  {
    id: 'acc_wings',
    category: 'accessory',
    name: 'Alas Solares',
    description: 'Alas metálicas desplegables de rango legendario.',
    priceSC: 1800,
    primaryColor: '#FDE047',
    secondaryColor: '#EA580C',
    rarity: 'Legendario',
  },

  // Profile Frames
  {
    id: 'frame_none',
    category: 'frame',
    name: 'Marco Estándar',
    description: 'Borde limpio en gris pizarra.',
    priceSC: 0,
    primaryColor: '#475569',
    secondaryColor: '#1E293B',
    rarity: 'Inicial',
  },
  {
    id: 'frame_ember',
    category: 'frame',
    name: 'Marco Magma',
    description: 'Anillo ardiente de brasas volcánicas.',
    priceSC: 350,
    primaryColor: '#F97316',
    secondaryColor: '#EF4444',
    rarity: 'Raro',
  },
  {
    id: 'frame_frost',
    category: 'frame',
    name: 'Marco Escarcha',
    description: 'Cristales polares alrededor de tu avatar.',
    priceSC: 400,
    primaryColor: '#38BDF8',
    secondaryColor: '#0284C7',
    rarity: 'Raro',
  },
  {
    id: 'frame_emerald',
    category: 'frame',
    name: 'Marco Jade Real',
    description: 'Relieve ornamental de las ruinas antiguas.',
    priceSC: 650,
    primaryColor: '#10B981',
    secondaryColor: '#F59E0B',
    rarity: 'Épico',
  },
  {
    id: 'frame_champion',
    category: 'frame',
    name: 'Marco Corona Suprema',
    description: 'Aro dorado forjado para rachas imparables.',
    priceSC: 1250,
    primaryColor: '#FBBF24',
    secondaryColor: '#D97706',
    rarity: 'Legendario',
  },

  // Stickers (appear above your head in-match)
  {
    id: 'sticker_gg',
    category: 'sticker',
    name: 'Sticker ¡GG!',
    description: 'Felicita a tus rivales sobre tu cabeza tras una gran jugada.',
    priceSC: 0,
    primaryColor: '#10B981',
    secondaryColor: '#064E3B',
    rarity: 'Inicial',
    stickerSymbol: '🏆',
    stickerLabel: 'GG!',
  },
  {
    id: 'sticker_salute',
    category: 'sticker',
    name: 'Sticker Saludo',
    description: 'Saluda antes de comenzar los golpes en la plataforma.',
    priceSC: 0,
    primaryColor: '#38BDF8',
    secondaryColor: '#0C4A6E',
    rarity: 'Inicial',
    stickerSymbol: '👋',
    stickerLabel: 'HOLA',
  },
  {
    id: 'sticker_slap',
    category: 'sticker',
    name: 'Sticker ¡ZAS!',
    description: 'Cartel explosivo tras conectar una bofetada limpia.',
    priceSC: 200,
    primaryColor: '#F59E0B',
    secondaryColor: '#78350F',
    rarity: 'Raro',
    stickerSymbol: '💥',
    stickerLabel: '¡ZAS!',
  },
  {
    id: 'sticker_laugh',
    category: 'sticker',
    name: 'Sticker Risa',
    description: 'Burla amistosa cuando esquivas un golpe al borde.',
    priceSC: 250,
    primaryColor: '#FBBF24',
    secondaryColor: '#713F12',
    rarity: 'Raro',
    stickerSymbol: '😂',
    stickerLabel: 'JAJA',
  },
  {
    id: 'sticker_fire',
    category: 'sticker',
    name: 'Sticker Fuego Total',
    description: 'Presume tu racha encendida por toda la arena.',
    priceSC: 300,
    primaryColor: '#F97316',
    secondaryColor: '#7C2D12',
    rarity: 'Raro',
    stickerSymbol: '🔥',
    stickerLabel: 'ON FIRE',
  },
  {
    id: 'sticker_ice',
    category: 'sticker',
    name: 'Sticker Frío Polar',
    description: 'Sangre fría incluso al filo de la plataforma.',
    priceSC: 350,
    primaryColor: '#0EA5E9',
    secondaryColor: '#082F49',
    rarity: 'Épico',
    stickerSymbol: '❄️',
    stickerLabel: 'FRÍO',
  },
  {
    id: 'sticker_skull',
    category: 'sticker',
    name: 'Sticker K.O.',
    description: 'Marca clásica justo después de mandar a alguien al abismo.',
    priceSC: 450,
    primaryColor: '#EF4444',
    secondaryColor: '#450A0A',
    rarity: 'Épico',
    stickerSymbol: '💀',
    stickerLabel: 'K.O.',
  },
  {
    id: 'sticker_king',
    category: 'sticker',
    name: 'Sticker Rey Supremo',
    description: 'Corona flotante exclusiva de campeones de SlapRoyale.',
    priceSC: 700,
    primaryColor: '#FDE047',
    secondaryColor: '#312E81',
    rarity: 'Legendario',
    stickerSymbol: '👑',
    stickerLabel: 'REY',
  },
];

export interface SlapCoinPack {
  id: string;
  amountSC: number;
  bonusSC: number;
  priceUsd: number;
  label: string;
  badge?: string;
}

export const SLAPCOIN_PACKS: SlapCoinPack[] = [
  { id: 'pack_500', amountSC: 500, bonusSC: 0, priceUsd: 1.99, label: 'Bolsa de Iniciado' },
  { id: 'pack_1500', amountSC: 1500, bonusSC: 250, priceUsd: 4.99, label: 'Cofre de Retador', badge: '+250 Extra' },
  { id: 'pack_3500', amountSC: 3500, bonusSC: 700, priceUsd: 9.99, label: 'Bóveda de Campeón', badge: 'Más Popular' },
  { id: 'pack_8000', amountSC: 8000, bonusSC: 2000, priceUsd: 19.99, label: 'Tesoro Imperial', badge: '+2,000 Extra' },
];

export interface PlayerLoadout {
  suit: string;
  hat: string;
  accessory: string;
  frame: string;
}

export interface RoomSummary {
  id: string;
  code: string;
  name: string;
  mapId: MapId;
  mode: GameMode;
  maxPlayers: number;
  playerCount: number;
  fillWithBots: boolean;
  status: 'waiting' | 'playing' | 'finished';
  hostName: string;
}

export interface LobbyPlayerInfo {
  id: string;
  username: string;
  playerCode: string;
  isBot: boolean;
  team: TeamId;
  loadout: PlayerLoadout;
  winStreak: number;
  photoData?: string;
}

export interface ActorSnapshot {
  id: string;
  username: string;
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
  knockouts: number;
  slapCooldown: number;
  slapAnim: number;
  dodgeCooldown: number;
  dodgeActive: boolean;
  hitFlash: number;
  loadout: PlayerLoadout;
  winStreak: number;
  activeStickerId?: string | null;
}

export interface SlapEvent {
  id: string;
  attackerId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hit: boolean;
  dodged: boolean;
}

export interface MatchStateSnapshot {
  roomId: string;
  code: string;
  mapId: MapId;
  mode: GameMode;
  status: 'waiting' | 'playing' | 'finished';
  timeRemaining: number; // seconds, -1 for infinite
  elapsed: number;
  actors: ActorSnapshot[];
  lobbyPlayers: LobbyPlayerInfo[];
  events: SlapEvent[];
  winnerIds: string[];
  winnerTeam: TeamId;
  finishReason: string;
}

export interface PlayerInputState {
  moveX?: number; // -1..1
  moveZ?: number; // -1..1
  jump?: boolean;
  slap?: boolean;
  dodge?: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  username: string;
  text: string;
  channel: 'global' | 'sala';
  roomId?: string;
  createdAt: number;
}

export type ChallengeMetric =
  | 'total_knockouts'
  | 'total_wins'
  | 'best_streak'
  | 'unique_maps'
  | 'practice_matches'
  | 'owned_shop_items';

export interface ChallengeDefinition {
  id: string;
  title: string;
  description: string;
  rewardSC: number;
  target: number;
  metric: ChallengeMetric;
  badgeLabel: string;
}

export const CHALLENGE_CATALOG: ChallengeDefinition[] = [
  {
    id: 'first_knockouts',
    title: 'Primeros Golpes',
    description: 'Expulsa a 3 rivales fuera de la plataforma en cualquier modo.',
    rewardSC: 150,
    target: 3,
    metric: 'total_knockouts',
    badgeLabel: 'Combate',
  },
  {
    id: 'practice_session',
    title: 'Entrenamiento IA',
    description: 'Completa 1 sesión en el Centro de Práctica logrando al menos 1 expulsión.',
    rewardSC: 140,
    target: 1,
    metric: 'practice_matches',
    badgeLabel: 'Práctica',
  },
  {
    id: 'first_victory',
    title: 'Primera Victoria',
    description: 'Gana 1 partida en Competitivo, Equipos o Tiempo Infinito.',
    rewardSC: 250,
    target: 1,
    metric: 'total_wins',
    badgeLabel: 'Victoria',
  },
  {
    id: 'arena_explorer',
    title: 'Explorador de Arenas',
    description: 'Juega partidas en al menos 2 mapas diferentes (Volcán, Ruinas, Nieve o Espacio).',
    rewardSC: 300,
    target: 2,
    metric: 'unique_maps',
    badgeLabel: 'Mapas',
  },
  {
    id: 'streak_two',
    title: 'Racha Imparable',
    description: 'Alcanza una racha de 2 victorias consecutivas sin perder.',
    rewardSC: 400,
    target: 2,
    metric: 'best_streak',
    badgeLabel: 'Racha',
  },
  {
    id: 'collector_five',
    title: 'Coleccionista de Estilo',
    description: 'Desbloquea 3 artículos de la tienda (trajes, gorros, accesorios, marcos o stickers).',
    rewardSC: 350,
    target: 3,
    metric: 'owned_shop_items',
    badgeLabel: 'Tienda',
  },
  {
    id: 'ring_master',
    title: 'Rey del Borde',
    description: 'Acumula 15 expulsiones totales mandando rivales fuera de la plataforma.',
    rewardSC: 500,
    target: 15,
    metric: 'total_knockouts',
    badgeLabel: 'Combate',
  },
  {
    id: 'veteran_wins',
    title: 'Campeón Veterano',
    description: 'Consigue 5 victorias totales en partidas oficiales.',
    rewardSC: 750,
    target: 5,
    metric: 'total_wins',
    badgeLabel: 'Élite',
  },
];
