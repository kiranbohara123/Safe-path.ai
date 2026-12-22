import type { SafetyAchievement } from '../types';

export const MOCK_ACHIEVEMENTS: SafetyAchievement[] = [
  {
    id: 'ach-01',
    title: 'First Safe Steps',
    description: 'Completed your very first AI-guided safe journey',
    iconName: 'Footprints',
    earnedDate: 'Jun 12, 2026',
    progress: 100,
    unlocked: true,
    category: 'navigation'
  },
  {
    id: 'ach-02',
    title: 'Night Sentinel',
    description: 'Completed 10 night commutes using 95%+ safety routes',
    iconName: 'Moon',
    earnedDate: 'Jul 04, 2026',
    progress: 100,
    unlocked: true,
    category: 'navigation'
  },
  {
    id: 'ach-03',
    title: 'Community Shield',
    description: 'Submitted 5 verified community safety incident reports',
    iconName: 'ShieldCheck',
    earnedDate: 'Jul 28, 2026',
    progress: 100,
    unlocked: true,
    category: 'community'
  },
  {
    id: 'ach-04',
    title: 'Guardian Angel',
    description: 'Maintained active live tracking sessions with 3 guardians',
    iconName: 'Users',
    earnedDate: 'Aug 01, 2026',
    progress: 100,
    unlocked: true,
    category: 'guardian'
  },
  {
    id: 'ach-05',
    title: 'Streetlight Scout',
    description: 'Reported 3 dark stretches that led to city municipal light repair',
    iconName: 'SunMedium',
    progress: 66,
    unlocked: false,
    category: 'community'
  },
  {
    id: 'ach-06',
    title: '100 Safe Kilometers',
    description: 'Travelled over 100 km using SAFEPATH AI route guidance',
    iconName: 'Award',
    progress: 82,
    unlocked: false,
    category: 'streak'
  }
];
