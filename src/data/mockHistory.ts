import type { TripRecord } from '../types';

export const MOCK_HISTORY: TripRecord[] = [
  {
    id: 'trip-901',
    date: 'Today, 8:45 PM',
    origin: 'Financial District Office',
    destination: 'Greenwich Student Residence',
    distance: '3.8 km',
    duration: '14 mins',
    safetyScore: 96,
    transportMode: 'walk',
    status: 'completed',
    guardianNotified: true
  },
  {
    id: 'trip-902',
    date: 'Yesterday, 10:15 PM',
    origin: 'City Center Public Library',
    destination: 'Greenwich Student Residence',
    distance: '2.5 km',
    duration: '8 mins',
    safetyScore: 92,
    transportMode: 'scooter',
    status: 'completed',
    guardianNotified: true
  },
  {
    id: 'trip-903',
    date: 'Aug 1, 2026 - 11:30 PM',
    origin: 'Tech Innovation Hub',
    destination: 'Central Station Metro',
    distance: '4.2 km',
    duration: '12 mins',
    safetyScore: 89,
    transportMode: 'car',
    status: 'completed',
    guardianNotified: false
  },
  {
    id: 'trip-904',
    date: 'Jul 30, 2026 - 9:10 PM',
    origin: 'University Campus Library',
    destination: 'East Side Apartments',
    distance: '3.1 km',
    duration: '15 mins',
    safetyScore: 94,
    transportMode: 'walk',
    status: 'completed',
    guardianNotified: true
  },
  {
    id: 'trip-905',
    date: 'Jul 28, 2026 - 10:45 PM',
    origin: 'Northside Medical Center',
    destination: 'Greenwich Student Residence',
    distance: '5.0 km',
    duration: '18 mins',
    safetyScore: 98,
    transportMode: 'transit',
    status: 'completed',
    guardianNotified: true
  }
];
