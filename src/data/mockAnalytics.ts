export const MOCK_ANALYTICS = {
  totalKmWalked: '248.5 km',
  averageSafetyScore: 94.2,
  incidentsAvoided: 14,
  activeGuardiansCount: 3,
  weeklySafetyTrends: [
    { day: 'Mon', score: 92, distance: 4.2 },
    { day: 'Tue', score: 95, distance: 5.1 },
    { day: 'Wed', score: 88, distance: 3.8 },
    { day: 'Thu', score: 96, distance: 6.4 },
    { day: 'Fri', score: 91, distance: 7.2 },
    { day: 'Sat', score: 97, distance: 8.5 },
    { day: 'Sun', score: 98, distance: 4.0 }
  ],
  hourlyRiskProfile: [
    { hour: '06:00', riskIndex: 12, streetlight: 95 },
    { hour: '09:00', riskIndex: 8, streetlight: 100 },
    { hour: '12:00', riskIndex: 5, streetlight: 100 },
    { hour: '15:00', riskIndex: 7, streetlight: 100 },
    { hour: '18:00', riskIndex: 18, streetlight: 98 },
    { hour: '21:00', riskIndex: 32, streetlight: 92 },
    { hour: '00:00', riskIndex: 54, streetlight: 84 },
    { hour: '03:00', riskIndex: 68, streetlight: 78 }
  ],
  communityImpactStats: {
    totalReportsSubmitted: 8,
    streetlightsRepairedByCity: 5,
    verifiedSafeHavensAdded: 3,
    communityUpvotesReceived: 142
  }
};
