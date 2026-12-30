import { BookOpen, Brain, Coffee, Dumbbell, Star } from 'lucide-react';
import { getRoomDisplayName, getRoomIcon, splitLeadingEmoji } from '../components/ui/icons';

describe('legacy emoji in room names', () => {
  it('strips a leading emoji, including variation selectors', () => {
    expect(splitLeadingEmoji('📚 Deep Work Session')).toEqual({ emoji: '📚', text: 'Deep Work Session' });
    expect(splitLeadingEmoji('✍️ Writing Sprint session').text).toBe('Writing Sprint session');
    expect(getRoomDisplayName({ name: 'Plain name' })).toBe('Plain name');
  });

  it('keeps a name made only of emoji intact', () => {
    expect(splitLeadingEmoji('🔥')).toEqual({ emoji: '', text: '🔥' });
  });

  it('picks a line icon from the emoji, then the name, then the tag', () => {
    expect(getRoomIcon({ name: '📚 Anything' })).toBe(BookOpen);
    expect(getRoomIcon({ name: 'Coffee Break' })).toBe(Coffee);
    expect(getRoomIcon({ name: 'Deep Work Session' })).toBe(Brain);
    expect(getRoomIcon({ name: 'Evening Workout' })).toBe(Dumbbell);
    expect(getRoomIcon({ name: 'Untitled', tag: 'other' })).toBe(Star);
  });
});
