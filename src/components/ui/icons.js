import React from 'react';
import {
  Activity, Ban, BookOpen, Brain, Briefcase, CalendarDays, CodeXml, Coffee, Crown, Dumbbell, Flame,
  Flower2, Footprints, Gauge, HeartPulse, Hourglass, Lightbulb, Moon, Palette, PenLine, Sparkles,
  Star, Sun, Sunrise, Target, Timer, TrendingUp, Trophy, Users, Volleyball, Wind, Zap,
} from 'lucide-react';

// Line icons that replace the legacy emoji used for categories and achievements
const CATEGORY_ICONS = {
  cardio: HeartPulse,
  strength: Dumbbell,
  flexibility: Flower2,
  sports: Volleyball,
  mixed: Flame,
  workout: Dumbbell,
  fitness: Activity,
  study: BookOpen,
  meeting: Users,
  productivity: Brain,
  wellness: Moon,
};

const ACHIEVEMENT_ICONS = {
  first_timer: Target,
  early_bird: Sunrise,
  night_owl: Moon,
  century_club: Gauge,
  streak_7: Flame,
  streak_30: Crown,
  speed_demon: Zap,
  dedicated: Trophy,
};

const CHALLENGE_ICONS = {
  completions: Target,
  time: Hourglass,
  streak: Flame,
  morning: Sunrise,
  pomodoro: Brain,
};

const INSIGHT_ICONS = {
  morning: Sunrise,
  evening: Moon,
  duration: Timer,
  day: CalendarDays,
  streak: TrendingUp,
};

export const getCategoryIcon = (category) => CATEGORY_ICONS[String(category || '').toLowerCase()] || Timer;
export const getAchievementIcon = (id) => ACHIEVEMENT_ICONS[id] || Sparkles;
export const getChallengeIcon = (type) => CHALLENGE_ICONS[type] || Target;
export const getInsightIcon = (kind) => INSIGHT_ICONS[kind] || Lightbulb;

// Legacy emoji still stored in room names, templates and scenes, mapped to line icons
const EMOJI_ICONS = {
  '📚': BookOpen, '📖': BookOpen, '☕': Coffee, '💪': Dumbbell, '🏋': Dumbbell, '🍅': Timer,
  '⏱': Timer, '⏰': Timer, '🧠': Brain, '🎨': Palette, '🧘': Flower2, '💻': CodeXml, '✍': PenLine,
  '🔥': Flame, '🏃': Footprints, '🎯': Target, '☀': Sun, '🌬': Wind, '👥': Users, '💼': Briefcase,
  '🚫': Ban, '⭐': Star, '✨': Sparkles,
};

const ROOM_TAG_ICONS = {
  work: Briefcase,
  study: BookOpen,
  creative: Palette,
  fitness: Dumbbell,
  wellness: Flower2,
  other: Star,
};

const SCENE_ICONS = {
  none: Ban,
  coffee: Coffee,
  deepWork: Brain,
  exercise: Dumbbell,
  reading: BookOpen,
  meditation: Flower2,
  creative: Palette,
  study: BookOpen,
  meeting: Users,
};

const LEADING_EMOJI = /^\s*(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}\uFE0F?)*)\s*/u;

const normalizeEmoji = (emoji) => String(emoji || '').replace(/\uFE0F/g, '').split('\u200D')[0];

export const getEmojiIcon = (emoji) => EMOJI_ICONS[normalizeEmoji(emoji)] || null;

// Splits "📚 Deep Work" into { emoji: '📚', text: 'Deep Work' }
export function splitLeadingEmoji(value) {
  const str = String(value || '');
  const match = str.match(LEADING_EMOJI);
  if (!match || match[0].length === str.length) return { emoji: '', text: str };
  return { emoji: match[1], text: str.slice(match[0].length) };
}

export const getRoomDisplayName = (room) => splitLeadingEmoji(room?.name).text;

const ROOM_NAME_ICONS = [
  [/coffee|break/i, Coffee],
  [/pomodoro/i, Timer],
  [/deep work|focus/i, Brain],
  [/workout|fitness|gym|hiit|exercise/i, Dumbbell],
  [/run|cardio/i, Footprints],
  [/study|read|learn|book/i, BookOpen],
  [/medita|yoga|mindful|breath/i, Flower2],
  [/code|coding|program|dev/i, CodeXml],
  [/writ/i, PenLine],
  [/creative|design|art/i, Palette],
];

export function getRoomIcon(room) {
  const { emoji, text } = splitLeadingEmoji(room?.name);
  const byName = ROOM_NAME_ICONS.find(([pattern]) => pattern.test(text));
  return getEmojiIcon(emoji) || (byName && byName[1]) || ROOM_TAG_ICONS[room?.tag] || Users;
}

export const getSceneIcon = (sceneId, scene) => SCENE_ICONS[sceneId] || getEmojiIcon(scene?.emoji) || Sparkles;

// Renders the line icon for a known emoji; unknown (user-chosen) emoji are shown as-is
export function EmojiIcon({ emoji, fallback: Fallback = null, size = 18, ...rest }) {
  const Icon = getEmojiIcon(emoji);
  if (Icon) return <Icon size={size} strokeWidth={1.75} aria-hidden="true" {...rest} />;
  if (emoji) return <span aria-hidden="true" {...rest}>{emoji}</span>;
  return Fallback ? <Fallback size={size} strokeWidth={1.75} aria-hidden="true" {...rest} /> : null;
}

const LEVELS = { beginner: 1, easy: 1, intermediate: 2, medium: 2, advanced: 3, hard: 3 };

// Three ascending bars, filled up to the difficulty level
export function DifficultyMeter({ difficulty }) {
  const level = LEVELS[String(difficulty || '').toLowerCase()] || 0;
  return (
    <span className="ff-level" aria-hidden="true">
      {[1, 2, 3].map((bar) => (
        <span key={bar} className={bar <= level ? 'ff-level__bar is-on' : 'ff-level__bar'} />
      ))}
    </span>
  );
}

