import React from 'react';
import {
  AppWindow, Blocks, Brush, CircleOff, Clapperboard, Cloud, CloudFog, CloudLightning, CloudRain, Coffee, Feather,
  Film, Flame, Flower, Flower2, Gem, Grid3x3, Haze, Landmark, Lamp, LampCeiling, Leaf, Moon, MountainSnow, Palette,
  PanelsTopLeft, PartyPopper, Rainbow, Snowflake, Sparkle, Sparkles, Sprout, Stars, Store, Sun, Sunset, Terminal,
  Tornado, TreePalm, Waves, Wind,
} from 'lucide-react';

// Maps weatherEffects `iconKey` values to lucide line icons.
export const WEATHER_ICON_COMPONENTS = {
  off: CircleOff,
  rain: CloudRain,
  cloud: Cloud,
  sun: Sun,
  fog: CloudFog,
  frost: Snowflake,
  window: AppWindow,
  waves: Waves,
  sparkles: Sparkles,
  snow: Snowflake,
  leaf: Leaf,
  flower: Flower2,
  blossom: Flower,
  sparkle: Sparkle,
  feather: Feather,
  lantern: LampCeiling,
  aurora: Rainbow,
  stars: Stars,
  sunset: Sunset,
  palm: TreePalm,
  haze: Haze,
  mountain: MountainSnow,
  sprout: Sprout,
  coffee: Coffee,
  flame: Flame,
  embers: Wind,
  shoji: PanelsTopLeft,
  storm: CloudLightning,
  columns: Landmark,
  market: Store,
  'night-market': Lamp,
  swirl: Tornado,
  palette: Palette,
  moon: Moon,
  brush: Brush,
  stage: Clapperboard,
  mosaic: Gem,
  film: Film,
  blocks: Blocks,
  terminal: Terminal,
  grid: Grid3x3,
  party: PartyPopper,
};

export const WeatherEffectIcon = ({ iconKey, size = 20 }) => {
  const Icon = WEATHER_ICON_COMPONENTS[iconKey] || Sparkles;
  return <Icon size={size} strokeWidth={1.75} aria-hidden="true" />;
};
