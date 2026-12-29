import React from 'react';
import { Users, Clock, Zap, Gift, Award, Music, Palette, Eye, Sparkles, Lightbulb } from 'lucide-react';
import { Button, Modal } from './ui';
import '../styles/ff-app.css';

/**
 * InfoModal Component
 * Explains the main features of the Timer App
 * - Multiple Timer Visualizations
 * - Focus Rooms & Collaboration
 * - Advanced Timer Modes
 * - Themes & Visual Effects
 * - Achievements & Gamification
 * - Custom Music & Scenes
 */
export default function InfoModal({ onClose }) {
	const features = [
		{
			icon: Clock,
			title: 'Multiple Timer Visualizations',
			description: 'Choose from 5 different timer displays: Default (classic), Compact (minimal), Minimal (immersive), Card Stack (modern), and Timeline (split-screen). Each visualization adapts to your current timer mode.'
		},
		{
			icon: Users,
			title: 'Focus Rooms & Collaboration',
			description: 'Create or join collaborative focus spaces. Set shared goals, track time together, and stay accountable as a group for workouts, work sessions, or study. Real-time presence indicators show who\'s active.'
		},
		{
			icon: Zap,
			title: 'Advanced Timer Modes',
			description: 'Simple timers, interval training (work/rest cycles), sequences (multi-step routines), and stopwatch mode. Perfect for HIIT workouts, Pomodoro sessions, or complex training programs.'
		},
		{
			icon: Award,
			title: 'Achievements & Gamification',
			description: 'Unlock badges for milestones: first timer completion, 7-day streaks, 100 sessions, and more. Track your progress in fitness, focus, and productivity with detailed statistics.'
		},
		{
			icon: Gift,
			title: 'Time Capsule',
			description: 'Write messages to your future self. Set them to open after days or weeks. Receive encouragement, motivation, and reminders from your past self at the perfect moment.'
		},
		{
			icon: Music,
			title: 'Custom Music & Scenes',
			description: 'Upload your own background music (MP3/WAV/OGG/AAC/FLAC) and choose from immersive scenes like coffee shop, fireplace, or nature. Files are stored locally in your browser.'
		},
		{
			icon: Palette,
			title: 'Themes & Customization',
			description: 'Choose from multiple themes including Minimal Light, Clean Mode, and custom color schemes. Themes adapt automatically to light/dark modes and can be customized per timer type.'
		},
		{
			icon: Eye,
			title: 'Visual Effects & Scenes',
			description: 'Immerse yourself with particle effects like realistic coffee steam, crackling fireplaces, and weather animations. Choose from various scenes to enhance your focus environment.'
		}
	];

	return (
		<Modal
			onClose={onClose}
			titleId="info-modal-title"
			title="Welcome to Timer App"
			subtitle="Everything you can do, at a glance."
			icon={<Sparkles size={22} strokeWidth={1.75} />}
			size="lg"
			footer={<Button onClick={onClose} block>Got it!</Button>}
		>
			<div className="ff-form">
				<p className="ff-muted" style={{ margin: 0, lineHeight: 1.6 }}>
					A comprehensive timer application with multiple visualization modes, collaborative focus rooms, advanced timer features, and immersive scenes. Perfect for workouts, work sessions, study, or any timed activity. Here's what you can do:
				</p>

				<ul className="ff-option-grid ff-feature-grid">
					{features.map((feature) => {
						const Icon = feature.icon;
						return (
							<li key={feature.title} className="ff-option ff-option--static">
								<span className="ff-option__icon" aria-hidden="true">
									<Icon size={20} strokeWidth={1.75} />
								</span>
								<span className="ff-option__text">
									<h3 className="ff-option__title ff-feature-title">{feature.title}</h3>
									<p className="ff-option__desc ff-feature-desc">{feature.description}</p>
								</span>
							</li>
						);
					})}
				</ul>

				<div className="ff-callout ff-callout--plain">
					<Lightbulb size={18} strokeWidth={1.75} aria-hidden="true" style={{ color: 'var(--ff-accent)' }} />
					<div className="ff-hint" style={{ margin: 0 }}>
						<p style={{ margin: 0 }}>
							<strong>Tip:</strong> Try different timer visualizations in Settings! The Minimal mode is perfect for immersive focus, while Card Stack works great for sequences. Join Focus Rooms to collaborate with others!
						</p>
						<p style={{ margin: '8px 0 0 0' }}>
							<strong>Note on exports:</strong> World clocks, custom themes, uploaded music, and timer visualizations are currently stored locally and are not included in the app export/import feature. Uploaded music is saved in your browser (IndexedDB) and is device-specific.
						</p>
					</div>
				</div>
			</div>
		</Modal>
	);
}
