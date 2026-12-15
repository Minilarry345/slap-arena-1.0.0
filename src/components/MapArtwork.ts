import ruinsImg from '../assets/images/map_ruins_arena_1797260354309.jpg';
import snowImg from '../assets/images/map_snow_arena_1797260355619.jpg';
import spaceImg from '../assets/images/map_space_arena_1797260355451.jpg';
import volcanImg from '../assets/images/map_volcano_arena_1797260355211.jpg';
import shopVaultImg from '../assets/images/shop_vault_banner_1797260355906.jpg';
import type { MapId } from '../types/game';

export const MAP_ARTWORK: Record<MapId, string> = {
  volcan: volcanImg,
  ruinas: ruinsImg,
  nieve: snowImg,
  espacio: spaceImg,
};

export const SHOP_VAULT_BANNER = shopVaultImg;
