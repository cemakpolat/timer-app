import React from 'react';
import {
  Activity, BookOpen, Brain, CalendarDays, Crown, Dumbbell, Flame, Flower2, Gauge, HeartPulse,
  Hourglass, Lightbulb, Moon, Sparkles, Sunrise, Target, Timer, TrendingUp, Trophy, Users,
  Volleyball, Zap,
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

