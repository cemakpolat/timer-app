import React from 'react';
import { Eye, EyeOff, Armchair, Hand, Droplets, RefreshCw, Wind, Footprints, PersonStanding, Brain, Bell } from 'lucide-react';

export const REMINDER_ICONS = {
  eyes_20_20_20: Eye,
  microbreak: EyeOff,
  posture: Armchair,
  wrist_stretch: Hand,
  hydration: Droplets,
  neck_shoulders: RefreshCw,
  deep_breathing: Wind,
  movement: Footprints,
  back_stretch: PersonStanding,
  mental_reset: Brain,
};

export function ReminderIcon({ id, size = 20, ...rest }) {
  const Icon = REMINDER_ICONS[id] || Bell;
  return <Icon size={size} strokeWidth={1.75} aria-hidden="true" {...rest} />;
}
