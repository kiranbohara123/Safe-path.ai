import { Request, Response, NextFunction } from 'express';
import { Trip } from '../trips/trip.model';
import { Incident } from '../incidents/incident.model';
import { SosEvent } from '../sos/sos.model';
import { Guardian } from '../guardians/guardian.model';
import { User } from '../users/user.model';

export const getUserDashboard = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;

    const [
      totalTrips,
      completedTrips,
      ongoingTrips,
      totalGuardians,
      totalIncidentsReported,
      totalSosTriggered,
      recentTrips,
    ] = await Promise.all([
      Trip.countDocuments({ user: userId }),
      Trip.countDocuments({ user: userId, status: 'completed' }),
      Trip.countDocuments({ user: userId, status: 'ongoing' }),
      Guardian.countDocuments({ user: userId }),
      Incident.countDocuments({ reporter: userId }),
      SosEvent.countDocuments({ user: userId }),
      Trip.find({ user: userId })
        .sort('-createdAt')
        .limit(5)
        .select('origin.address destination.address distance duration safetyScore transportMode status startedAt'),
    ]);

    // Calculate average safety score
    const safetyAgg = await Trip.aggregate([
      { $match: { user: userId, status: 'completed' } },
      { $group: { _id: null, avgSafety: { $avg: '$safetyScore' }, totalKm: { $sum: { $toDouble: { $replaceAll: { input: '$distance', find: ' km', replacement: '' } } } } } },
    ]);

    const avgSafetyScore = safetyAgg.length > 0 ? Math.round(safetyAgg[0].avgSafety) : 0;
    const totalKmProtected = safetyAgg.length > 0 ? Math.round(safetyAgg[0].totalKm * 10) / 10 : 0;

    // Weekly safety trend (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const weeklyTrips = await Trip.aggregate([
      {
        $match: {
          user: userId,
          status: 'completed',
          createdAt: { $gte: sevenDaysAgo },
        },
      },
      {
        $group: {
          _id: { $dayOfWeek: '$createdAt' },
          avgSafety: { $avg: '$safetyScore' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weeklyTrend = dayNames.map((day, i) => {
      const match = weeklyTrips.find((w: any) => w._id === i + 1);
      return {
        day,
        safetyScore: match ? Math.round(match.avgSafety) : 0,
        trips: match ? match.count : 0,
      };
    });

    res.status(200).json({
      status: 'success',
      data: {
        stats: {
          totalTrips,
          completedTrips,
          ongoingTrips,
          totalGuardians,
          totalIncidentsReported,
          totalSosTriggered,
          avgSafetyScore,
          totalKmProtected,
        },
        weeklyTrend,
        recentTrips,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getCityAnalytics = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [
      totalIncidents,
      activeSOSCount,
      incidentsByType,
    ] = await Promise.all([
      Incident.countDocuments(),
      SosEvent.countDocuments({ status: 'active' }),
      Incident.aggregate([
        { $group: { _id: '$type', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.status(200).json({
      status: 'success',
      data: {
        totalIncidents,
        activeSOSCount,
        incidentsByType,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminDashboardStats = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const now = new Date();
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      dau,
      mau,
      totalTrips,
      totalIncidents,
      totalSos,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ lastActiveAt: { $gte: twentyFourHoursAgo } }),
      User.countDocuments({ lastActiveAt: { $gte: thirtyDaysAgo } }),
      Trip.countDocuments(),
      Incident.countDocuments(),
      SosEvent.countDocuments(),
    ]);

    res.status(200).json({
      status: 'success',
      data: {
        users: { total: totalUsers, dau, mau },
        trips: { total: totalTrips },
        incidents: { total: totalIncidents },
        sos: { total: totalSos },
        systemHealth: 'Online',
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getMostDangerousRoads = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Group incidents by address, count them, sort by count descending
    const dangerousRoads = await Incident.aggregate([
      { $match: { address: { $exists: true, $ne: '' }, status: { $ne: 'removed' } } },
      {
        $group: {
          _id: '$address',
          incidentCount: { $sum: 1 },
          types: { $push: '$type' },
          location: { $first: '$location' } // Just take the first location coordinates as an approximate
        }
      },
      { $sort: { incidentCount: -1 } },
      { $limit: 10 }
    ]);

    // Format output
    const formattedRoads = dangerousRoads.map((road) => {
      // Find the most frequent incident type for this road
      const typeCounts: Record<string, number> = {};
      road.types.forEach((t: string) => {
        typeCounts[t] = (typeCounts[t] || 0) + 1;
      });
      const primaryIssue = Object.keys(typeCounts).reduce((a, b) => typeCounts[a] > typeCounts[b] ? a : b);

      return {
        address: road._id,
        incidentCount: road.incidentCount,
        primaryIssue,
        location: road.location,
      };
    });

    res.status(200).json({
      status: 'success',
      data: {
        dangerousRoads: formattedRoads,
      },
    });
  } catch (error) {
    next(error);
  }
};

