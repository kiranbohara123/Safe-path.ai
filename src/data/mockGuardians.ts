import type { Guardian } from '../types';

export const MOCK_GUARDIANS: Guardian[] = [
  {
    id: 'g-01',
    name: 'Maya Lin',
    relationship: 'Sister',
    phone: '+1 (555) 234-5678',
    isOnline: true,
    lastActive: 'Active now',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
    isTracking: true,
    batteryLevel: 92,
    coordinates: [40.7300, -74.0050] // Moved North to avoid overlap
  },
  {
    id: 'g-02',
    name: 'David Jenkins',
    relationship: 'Father',
    phone: '+1 (555) 876-5432',
    isOnline: true,
    lastActive: '5 mins ago',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    isTracking: true,
    batteryLevel: 84,
    coordinates: [40.7280, -73.9850] // Moved East to avoid overlap
  },
  {
    id: 'g-03',
    name: 'Elena Rostova',
    relationship: 'Best Friend / Roommate',
    phone: '+1 (555) 432-1098',
    isOnline: false,
    lastActive: '1 hour ago',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    isTracking: false,
    batteryLevel: 45,
    coordinates: [40.7050, -74.0150] // Moved South to avoid overlap
  }
];
