import type { RouteOption } from '../types';

export const MOCK_ROUTES: RouteOption[] = [
  {
    id: 'route-safe-1',
    name: 'Via Grand Avenue & Metro Safe Corridor',
    type: 'safest',
    distance: '3.8 km',
    duration: '14 mins',
    safetyScore: 96,
    confidenceScore: 98,
    lightingPercent: 96,
    crowdDensity: 'High',
    traffic: 'Moderate',
    policeStationsCount: 2,
    hospitalCount: 1,
    weatherCondition: 'Clear 24°C',
    coordinates: [
      [40.7128, -74.0060],
      [40.7150, -74.0030],
      [40.7180, -74.0010],
      [40.7220, -73.9980],
      [40.7250, -73.9940]
    ],
    riskFactors: ['Minor sidewalk construction near 4th St'],
    safetyHighlights: [
      '96% continuous smart streetlight coverage',
      '24/7 CCTV monitored pedestrian walkways',
      'Active police patrol booth at Metro Plaza',
      '3 verified open safe-haven shops along route'
    ],
    aiExplanation: 'Recommended as the SAFEST route. High streetlamp illumination (96%), frequent municipal police patrols, and active pedestrian crowds reduce night-time risk to near zero.'
  },
  {
    id: 'route-balanced-2',
    name: 'Via Central Parkway',
    type: 'balanced',
    distance: '3.4 km',
    duration: '11 mins',
    safetyScore: 79,
    confidenceScore: 92,
    lightingPercent: 74,
    crowdDensity: 'Moderate',
    traffic: 'Clear',
    policeStationsCount: 1,
    hospitalCount: 1,
    weatherCondition: 'Clear 24°C',
    coordinates: [
      [40.7128, -74.0060],
      [40.7160, -74.0040],
      [40.7200, -73.9990],
      [40.7250, -73.9940]
    ],
    riskFactors: ['7-minute dark stretch near West Alley', 'Low pedestrian footfall after 10 PM'],
    safetyHighlights: [
      'Saves 3 minutes of travel time',
      'Includes 1 hospital emergency desk',
      'Good mobile 5G network reception'
    ],
    aiExplanation: 'A balanced route that saves 3 minutes. Caution advised between 9 PM - 5 AM due to moderate lighting drops along West Alley.'
  },
  {
    id: 'route-fastest-3',
    name: 'Via Industrial Bypass Road',
    type: 'fastest',
    distance: '2.9 km',
    duration: '9 mins',
    safetyScore: 48,
    confidenceScore: 89,
    lightingPercent: 32,
    crowdDensity: 'Low',
    traffic: 'Clear',
    policeStationsCount: 0,
    hospitalCount: 0,
    weatherCondition: 'Clear 24°C',
    coordinates: [
      [40.7128, -74.0060],
      [40.7190, -74.0080],
      [40.7230, -74.0000],
      [40.7250, -73.9940]
    ],
    riskFactors: [
      'Broken streetlights reported 2 days ago',
      'Isolated industrial park segment',
      'No emergency SOS booths available'
    ],
    safetyHighlights: ['Shortest geographic distance'],
    aiExplanation: 'HIGH RISK WARNING: This shortcut has only 32% streetlight coverage, zero active police stations, and 3 community reports of harassment in the past month. Not recommended at night.'
  }
];
