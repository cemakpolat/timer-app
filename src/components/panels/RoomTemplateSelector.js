import React from 'react';
import { ROOM_TEMPLATES } from '../../services/roomTemplates';
import { Clock, Users, Target, Briefcase, BookOpen, Palette, Dumbbell, Flower2, Star } from 'lucide-react';
import { EmojiIcon } from '../ui/icons';
import '../../styles/ff-rooms.css';

/**
 * RoomTemplateSelector Component
 *
 * Displays available room templates with details and selection option.
 * Used in room creation flow to help users pick a pre-configured template.
 *
 * Props:
 * - onSelectTemplate: Callback when template is selected
 * - selectedTemplateId: Id of the currently selected template (highlighted)
 * - onSkip: Optional callback to skip templates and create a custom room (renders a button when given)
 */

const CATEGORY_ICONS = {
  work: Briefcase,
  study: BookOpen,
  creative: Palette,
  fitness: Dumbbell,
  wellness: Flower2
};

export default function RoomTemplateSelector({ onSelectTemplate, onSkip, selectedTemplateId = null }) {
  // Group templates by category
  const grouped = {};
  ROOM_TEMPLATES.forEach(template => {
    if (!grouped[template.tag]) {
      grouped[template.tag] = [];
    }
    grouped[template.tag].push(template);
  });

  return (
    <div className="ff-form">
      {Object.entries(grouped).map(([category, templates]) => {
        const CategoryIcon = CATEGORY_ICONS[category] || Star;
        const headingId = `room-template-category-${category}`;
        return (
          <section key={category} className="ff-section" aria-labelledby={headingId}>
            <h3 id={headingId} className="ff-section__title">
              <CategoryIcon size={14} strokeWidth={1.75} aria-hidden="true" />
              {category.charAt(0).toUpperCase() + category.slice(1)}
            </h3>

            <div className="ff-rooms-template-grid">
              {templates.map(template => (
                <button
                  key={template.id}
                  type="button"
                  className="ff-option ff-rooms-template"
                  aria-pressed={selectedTemplateId === template.id}
                  onClick={() => onSelectTemplate(template)}
                >
                  <span className="ff-rooms-template__emoji" aria-hidden="true">
                    <EmojiIcon emoji={template.emoji} fallback={CATEGORY_ICONS[template.tag] || Star} size={26} />
                  </span>
                  <span className="ff-option__text">
                    <span className="ff-option__title">{template.name}</span>
                    <span className="ff-option__desc">{template.description}</span>
                  </span>
                  <span className="ff-meta">
                    <span>
                      <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
                      {Math.floor(template.duration / 60)}m
                      {template.breakDuration > 0 && ` + ${Math.floor(template.breakDuration / 60)}m breaks`}
                    </span>
                    <span>
                      <Users size={14} strokeWidth={1.75} aria-hidden="true" />
                      Up to {template.maxParticipants}
                    </span>
                  </span>
                  {template.goal && (
                    <span className="ff-rooms-template__goal">
                      <Target size={14} strokeWidth={1.75} aria-hidden="true" />
                      {template.goal}
                    </span>
                  )}
                  <span className="ff-rooms-template__cta">
                    {selectedTemplateId === template.id ? 'Selected' : 'Use This Template'}
                  </span>
                </button>
              ))}
            </div>
          </section>
        );
      })}

      {onSkip && (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <button type="button" className="ff-btn ff-btn--secondary ff-btn--md" onClick={onSkip}>
            Create Custom Room
          </button>
        </div>
      )}
    </div>
  );
}
