/**
 * Per-step ambience for composite routines ("phases").
 *
 * A step may carry:
 *   scene:      key into SCENES (colour palette + gradient)
 *   sceneStyle: { name, bg, accent } snapshot of a custom scene so room members
 *               who don't have that scene locally still see the same colours
 *   ambience:   { image?, video?, sound? } built-in asset ids / ambient sound name.
 *               sound === 'None' means "silence during this phase"; no sound means
 *               "keep the room's music".
 *
 * Only built-in media is allowed so every room member can load the same content.
 */

import { AMBIENT_SOUNDS, BUILT_IN_BACKGROUND_IMAGES, BUILT_IN_BACKGROUND_VIDEOS } from './constants';
import { BUILT_IN_SCENE_KEYS, SCENES } from '../features/timer/scenes';
import { getCompositeItems } from './roomTimerSteps';

export const SILENT_SOUND = 'None';

const SCENE_KEY_PATTERN = /^[A-Za-z0-9_]{1,60}$/;
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{3,8}$/;
const SCENE_BG_PATTERN = /^(?:#[0-9a-fA-F]{3,8}|(?:linear|radial)-gradient\([#0-9a-zA-Z.,%\s()-]{1,280}\))$/;

const findImage = (id) => BUILT_IN_BACKGROUND_IMAGES.find((image) => image.id === id) || null;
const findVideo = (id) => BUILT_IN_BACKGROUND_VIDEOS.find((video) => video.id === id) || null;
const findSound = (name) => AMBIENT_SOUNDS.find((sound) => sound.name === name && sound.file) || null;

export const PHASE_IMAGE_OPTIONS = BUILT_IN_BACKGROUND_IMAGES.map(({ id, name }) => ({ id, name }));
export const PHASE_VIDEO_OPTIONS = BUILT_IN_BACKGROUND_VIDEOS.map(({ id, name }) => ({ id, name }));
export const PHASE_SOUND_OPTIONS = AMBIENT_SOUNDS.filter((sound) => sound.file).map(({ name }) => name);

export function isSafeSceneBackground(value) {
  return typeof value === 'string' && SCENE_BG_PATTERN.test(value) && !/url\s*\(/i.test(value);
}

function sanitizeSceneStyle(style) {
  if (!style || typeof style !== 'object' || !isSafeSceneBackground(style.bg)) return null;
  const clean = { bg: style.bg };
  if (typeof style.name === 'string' && style.name.trim()) clean.name = style.name.trim().slice(0, 40);
  if (typeof style.accent === 'string' && HEX_COLOR_PATTERN.test(style.accent)) clean.accent = style.accent;
  return clean;
}

/**
 * Return only the valid ambience fields of a step, with no undefined values
 * (Firebase rejects undefined). Custom scenes are snapshotted into sceneStyle.
 */
export function pickStepAmbience(step) {
  if (!step || typeof step !== 'object') return {};
  const picked = {};

  if (typeof step.scene === 'string' && step.scene !== 'none' && SCENE_KEY_PATTERN.test(step.scene)) {
    picked.scene = step.scene;
    if (!BUILT_IN_SCENE_KEYS.includes(step.scene)) {
      const style = sanitizeSceneStyle(step.sceneStyle) || sanitizeSceneStyle(SCENES[step.scene]);
      if (style) picked.sceneStyle = style;
    }
  }

  const source = step.ambience && typeof step.ambience === 'object' ? step.ambience : {};
  const ambience = {};
  if (findImage(source.image)) ambience.image = source.image;
  else if (findVideo(source.video)) ambience.video = source.video;
  if (source.sound === SILENT_SOUND || findSound(source.sound)) ambience.sound = source.sound;
  if (Object.keys(ambience).length > 0) picked.ambience = ambience;

  return picked;
}

/**
 * Replace a step's ambience fields with the sanitized version of `changes`.
 */
export function withStepAmbience(step, changes) {
  const { scene: _scene, sceneStyle: _sceneStyle, ambience: _ambience, ...rest } = step;
  const merged = {
    scene: 'scene' in changes ? changes.scene : step.scene,
    sceneStyle: 'scene' in changes ? undefined : step.sceneStyle,
    ambience: { ...(step.ambience || {}), ...(changes.ambience || {}) },
  };
  return { ...rest, ...pickStepAmbience(merged) };
}

/** Drop invalid ambience fields and snapshot custom scene colours, keeping the rest of the step. */
export const sanitizeStepAmbience = (step) => withStepAmbience(step, {});

/**
 * Resolve a step into what should be shown/played.
 *   scene:    { key, name, bg, accent } | null
 *   backdrop: { type: 'image' | 'video', src, name } | null
 *   sound:    undefined (keep room music) | null (silence) | { name, file }
 */
export function resolveStepAmbience(step) {
  const { scene, sceneStyle, ambience = {} } = pickStepAmbience(step);

  let resolvedScene = null;
  if (scene) {
    const style = (BUILT_IN_SCENE_KEYS.includes(scene) ? SCENES[scene] : null) || sceneStyle || SCENES[scene];
    if (style && isSafeSceneBackground(style.bg)) {
      resolvedScene = { key: scene, name: style.name || scene, bg: style.bg, accent: style.accent || null };
    }
  }

  let backdrop = null;
  if (ambience.image) {
    const image = findImage(ambience.image);
    backdrop = { type: 'image', src: image.path, name: image.name };
  } else if (ambience.video) {
    const video = findVideo(ambience.video);
    backdrop = { type: 'video', src: video.url, name: video.name };
  }

  let sound;
  if (ambience.sound === SILENT_SOUND) sound = null;
  else if (ambience.sound) sound = { name: ambience.sound, file: findSound(ambience.sound).file };

  return { scene: resolvedScene, backdrop, sound };
}

export function hasStepAmbience(step) {
  const picked = pickStepAmbience(step);
  return Boolean(picked.scene || picked.ambience);
}

/** Short human-readable summary, e.g. "Deep Work · Forest Trees · Lo-fi Jazz Focus". */
export function describeStepAmbience(step) {
  const { scene, backdrop, sound } = resolveStepAmbience(step);
  const parts = [];
  if (scene) parts.push(scene.name);
  if (backdrop) parts.push(backdrop.name);
  if (sound === null) parts.push('Silence');
  else if (sound) parts.push(sound.name);
  return parts.join(' · ');
}

/**
 * Ambience of the phase a room is in right now, or null when no composite timer is running.
 * `key` changes on every phase transition (and when the timer restarts), never on ticks.
 */
export function getRoomPhaseAmbience(room) {
  if (!room?.timer || room.timerType !== 'composite') return null;
  const items = getCompositeItems(room);
  const stepIndex = room.currentStep || 0;
  const step = items[stepIndex];
  if (!step) return null;
  return {
    key: `${room.id}:${room.timer.startedAt}:${stepIndex}`,
    stepIndex,
    ...resolveStepAmbience(step),
  };
}
