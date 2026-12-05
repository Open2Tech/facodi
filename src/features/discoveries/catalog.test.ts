import { describe, expect, it } from 'vitest';
import { courseDiscoveries, discoveryLinks, discoveryByCourse, discoveryEmblem } from './catalog';
import { discoveryMilestones } from './milestones';
import pt from '@/i18n/locales/pt.json';
import en from '@/i18n/locales/en.json';
import es from '@/i18n/locales/es.json';
import fr from '@/i18n/locales/fr.json';
import { hasLegacyDiscoveryCaption } from './catalog';
import { COURSE_EMBLEMS } from '@/entities/course/courseEmblem';

describe('campus discovery coverage', () => {
  it('covers the 48 published courses verified on 2026-12-05 without duplicate reward IDs or destinations', () => {
    expect(Object.keys(courseDiscoveries)).toHaveLength(48);
    expect(discoveryByCourse.size).toBe(48);
    expect(new Set(discoveryLinks.map(item => item.id)).size).toBe(51);
    expect(new Set(discoveryLinks.map(item => item.to)).size).toBe(51);
    for (const id of discoveryByCourse.values()) expect(COURSE_EMBLEMS).toContain(discoveryEmblem(id));
  });
  it('has a real hint and caption in every locale without using fallback translations', () => {
    for (const locale of [pt, en, es, fr]) {
      for (const id of discoveryByCourse.values()) {
        const hints: Record<string, string> = locale.discoveries.hints;
        const messages: Record<string, string> = hasLegacyDiscoveryCaption(id) ? locale.course.emblem : locale.discoveries.messages;
        expect(hints[id]?.trim()).toBeTruthy();
        expect(messages[id]?.trim()).toBeTruthy();
      }
    }
  });
  it('retains the original edition milestone and extends the complete collection', () => {
    expect(discoveryMilestones.find(item => item.id === 'classic')?.target).toBe(27);
    expect(discoveryMilestones.find(item => item.id === 'complete')?.target).toBe(50);
    expect(discoveryMilestones.find(item => item.id === 'extended')?.target).toBe(51);
  });
});
