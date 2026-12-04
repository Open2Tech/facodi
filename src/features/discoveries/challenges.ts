import type { CourseDiscovery } from '@/features/discoveries/catalog';

export type ChallengeOption = 'a' | 'b';
export const challengeAnswers: Partial<Record<CourseDiscovery, ChallengeOption>> = {
  biology: 'b',
  astronomy: 'a',
  mechanicalEngineering: 'b',
  logistics: 'a',
  production: 'b',
  schoolBrazil: 'a',
  technicalInformatics: 'b',
  hotelManagement: 'a',
  languageEnglish: 'b',
  korean: 'a',
  accounting: 'a',
  computing: 'b',
  mathematics: 'a',
  civil: 'b',
  german: 'a',
  spanish: 'b',
  french: 'a',
  italian: 'b',
  japanese: 'a',
  professionalEnglish: 'b',
};
