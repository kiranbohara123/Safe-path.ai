import type { SafePlace } from '../types';

export const MOCK_SAFE_PLACES: SafePlace[] = [
  {
    id: 'sp1',
    name: '1st Precinct Booth',
    type: 'police',
    address: '16 Ericsson Pl, New York, NY 10013',
    coordinates: [40.7180, -74.0090],
    phone: '+1 (212) 334-0611',
    isOpen24Hours: true,
    distance: '0.4 km',
    rating: 4.9,
    features: ['24/7 Desk', 'Female Officer On Duty', 'Emergency Shelter Area', 'CCTV Network Hub']
  },
  {
    id: 'sp2',
    name: 'Downtown ER',
    type: 'hospital',
    address: '170 William St, New York, NY 10038',
    coordinates: [40.7080, -74.0020],
    phone: '+1 (212) 312-5000',
    isOpen24Hours: true,
    distance: '0.9 km',
    rating: 4.8,
    features: ['24/7 Trauma Desk', 'Security Guards', 'Free Wi-Fi', 'Public Transport Access']
  },
  {
    id: 'sp3',
    name: 'Transit Police Hub',
    type: 'police',
    address: '156 William St, New York, NY 10038',
    coordinates: [40.7140, -73.9990],
    phone: '+1 (212) 233-1288',
    isOpen24Hours: true,
    distance: '0.7 km',
    rating: 4.6,
    features: ['24/7 Illuminated Storefront', 'Security Cameras', 'First Aid Supplies']
  },
  {
    id: 'sp4',
    name: 'Safe Haven Cafe #4',
    type: 'safe_shelter',
    address: 'Grand Central Plaza, Hall C',
    coordinates: [40.7250, -74.0030],
    phone: '+1 (800) 555-SAFE',
    isOpen24Hours: true,
    distance: '0.3 km',
    rating: 4.9,
    features: ['Panic Emergency Button', 'Encrypted Wi-Fi', 'Security Personnel', 'Charging Stations']
  },
  {
    id: 'sp5',
    name: 'City Hospital North',
    type: 'hospital',
    address: 'Subway Station Entrance #4',
    coordinates: [40.7320, -73.9910],
    phone: '+1 (212) 555-0199',
    isOpen24Hours: true,
    distance: '1.2 km',
    rating: 4.7,
    features: ['Direct Line to Police', 'Bright Floodlights', 'Emergency Call Box']
  }
];
