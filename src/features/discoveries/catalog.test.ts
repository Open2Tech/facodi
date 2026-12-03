import { describe, expect, it } from 'vitest';
import { courseDiscoveries, discoveryLinks, discoveryByCourse, discoveryEmblem } from './catalog';
import { discoveryMilestones } from './milestones';
import { COURSE_EMBLEMS } from '@/entities/course/courseEmblem';

describe('campus discovery coverage', () => {
  it('covers the 47 published courses verified on 2026-12-03 without duplicate reward IDs or destinations', () => {
    expect(Object.keys(courseDiscoveries)).toHaveLength(47);
    expect(discoveryByCourse.size).toBe(47);
    expect(new Set(discoveryLinks.map(item => item.id)).size).toBe(50);
    expect(new Set(discoveryLinks.map(item => item.to)).size).toBe(50);
    for (const id of discoveryByCourse.values()) expect(COURSE_EMBLEMS).toContain(discoveryEmblem(id));
  });
  it('retains the original edition milestone and extends the complete collection', () => {
    expect(discoveryMilestones.find(item => item.id === 'classic')?.target).toBe(27);
    expect(discoveryMilestones.find(item => item.id === 'complete')?.target).toBe(50);
  });
});
