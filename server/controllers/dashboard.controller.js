const MainAgent = require('../models/MainAgent');
const SubAgent = require('../models/SubAgent');
const Application = require('../models/Application');
const Commission = require('../models/Commission');
const { AGENT_STATUSES, APPLICATION_STATUSES, COMMISSION_STATUSES, ROLES } = require('../config/constants');
const { escapeRegex } = require('../utils/security');

const PIPELINE_ORDER = [
  APPLICATION_STATUSES.SUBMITTED,
  APPLICATION_STATUSES.UNDER_REVIEW,
  APPLICATION_STATUSES.DOCUMENTS_REQUIRED,
  APPLICATION_STATUSES.CONDITIONAL_OFFER,
  APPLICATION_STATUSES.OFFERED,
  APPLICATION_STATUSES.ENROLLED,
  APPLICATION_STATUSES.REJECTED,
  APPLICATION_STATUSES.WITHDRAWN,
];

const getStatusBreakdown = async (match = {}) => {
  const rows = await Application.aggregate([
    { $match: match },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
  const rowMap = Object.fromEntries(rows.map((r) => [r._id, r.count]));
  const normalize = {
    [APPLICATION_STATUSES.UNDER_REVIEW]: (rowMap[APPLICATION_STATUSES.UNDER_REVIEW] || 0) + (rowMap[APPLICATION_STATUSES.REVIEW] || 0),
    [APPLICATION_STATUSES.OFFERED]: (rowMap[APPLICATION_STATUSES.OFFERED] || 0) + (rowMap[APPLICATION_STATUSES.OFFER] || 0),
  };
  return PIPELINE_ORDER.map((status) => ({
    status,
    count: normalize[status] ?? rowMap[status] ?? 0,
  }));
};

const getMonthlyEnrollments = async (match = {}) => {
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);

  const rows = await Application.aggregate([
    {
      $match: {
        ...match,
        status: APPLICATION_STATUSES.ENROLLED,
        createdAt: { $gte: sixMonthsAgo },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
        },
        count: { $sum: 1 },
      },
    },
  ]);
  const counts = Object.fromEntries(rows.map((r) => [`${r._id.year}-${r._id.month}`, r.count]));

  const series = [];
  for (let i = 0; i < 6; i += 1) {
    const d = new Date(sixMonthsAgo);
    d.setMonth(sixMonthsAgo.getMonth() + i);
    const key = `${d.getFullYear()}-${d.getMonth() + 1}`;
    series.push({
      month: d.toLocaleString('en', { month: 'short' }),
      count: counts[key] || 0,
    });
  }
  return series;
};

// ─── GET /api/dashboard/overview ─────────────────────────────
exports.getOverview = async (req, res, next) => {
  try {
    if (req.user.role === ROLES.MAIN_AGENT) {
      const mainAgent = await MainAgent.findOne({ userId: req.user._id }).lean();
      if (!mainAgent) return res.status(404).json({ success: false, message: 'Main Agent profile not found.' });

      const [totalSubAgents, pendingApprovals, totalApplications, enrolledApplications, recentApplications, statusBreakdown, monthlyEnrollments] = await Promise.all([
        SubAgent.countDocuments({ mainAgentId: mainAgent._id, status: AGENT_STATUSES.ACTIVE }),
        SubAgent.countDocuments({ mainAgentId: mainAgent._id, status: 'pendingApproval' }),
        Application.countDocuments({ mainAgentId: mainAgent._id }),
        Application.countDocuments({ mainAgentId: mainAgent._id, status: APPLICATION_STATUSES.ENROLLED }),
        Application.find({ mainAgentId: mainAgent._id })
          .populate('mainAgentId', 'contactPersonName companyName')
          .populate('subAgentId', 'fullName')
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
        getStatusBreakdown({ mainAgentId: mainAgent._id }),
        getMonthlyEnrollments({ mainAgentId: mainAgent._id }),
      ]);

      const conversionRate =
        totalApplications > 0
          ? Number(((enrolledApplications / totalApplications) * 100).toFixed(1))
          : 0;

      return res.json({
        success: true,
        data: {
          kpis: {
            totalMainAgents: 1,
            activeMainAgents: mainAgent.status === AGENT_STATUSES.ACTIVE ? 1 : 0,
            pendingApprovals,
            totalSubAgents,
            totalApplications,
            enrolledApplications,
            conversionRate,
            pendingCommissions: 0,
            totalCommissionPaid: 0,
            commissionsPaidCount: 0,
          },
          mouExpiringAgents: [],
          recentApplications,
          topAgents: [],
          statusBreakdown,
          monthlyEnrollments,
        },
      });
    }

    if (req.user.role === ROLES.SUB_AGENT) {
      const subAgent = await SubAgent.findOne({ userId: req.user._id }).populate(
        'mainAgentId',
        'contactPersonName companyName tier'
      );
      if (!subAgent) return res.status(404).json({ success: false, message: 'Sub-Agent profile not found.' });

      const [totalApplications, enrolledApplications, recentApplications, statusBreakdown, monthlyEnrollments] = await Promise.all([
        Application.countDocuments({ subAgentId: subAgent._id }),
        Application.countDocuments({ subAgentId: subAgent._id, status: APPLICATION_STATUSES.ENROLLED }),
        Application.find({ subAgentId: subAgent._id })
          .populate('mainAgentId', 'contactPersonName companyName')
          .populate('subAgentId', 'fullName')
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
        getStatusBreakdown({ subAgentId: subAgent._id }),
        getMonthlyEnrollments({ subAgentId: subAgent._id }),
      ]);

      const conversionRate =
        totalApplications > 0
          ? Number(((enrolledApplications / totalApplications) * 100).toFixed(1))
          : 0;

      return res.json({
        success: true,
        data: {
          kpis: {
            totalMainAgents: 0,
            activeMainAgents: 0,
            pendingApprovals: 0,
            totalSubAgents: 0,
            totalApplications,
            enrolledApplications,
            conversionRate,
            pendingCommissions: 0,
            totalCommissionPaid: 0,
            commissionsPaidCount: 0,
          },
          mouExpiringAgents: [],
          recentApplications,
          topAgents: [],
          statusBreakdown,
          monthlyEnrollments,
          subAgentContext: {
            subAgentId: subAgent.subAgentId || null,
            mainAgentName:
              subAgent.mainAgentId?.companyName ||
              subAgent.mainAgentId?.contactPersonName ||
              'Main Agent',
            mainAgentTier: subAgent.mainAgentId?.tier || null,
          },
        },
      });
    }

    const [
      totalMainAgents,
      activeMainAgents,
      pendingApprovals,
      totalSubAgents,
      totalApplications,
      enrolledApplications,
      pendingCommissions,
      paidCommissionsAgg,
      mouExpiringAgents,
      recentApplications,
    ] = await Promise.all([
      MainAgent.countDocuments(),
      MainAgent.countDocuments({ status: AGENT_STATUSES.ACTIVE }),
      MainAgent.countDocuments({ status: { $in: [AGENT_STATUSES.PENDING_REVIEW, AGENT_STATUSES.PENDING_APPROVAL, AGENT_STATUSES.PENDING_DOCUMENTS] } }),
      SubAgent.countDocuments({ status: 'active' }),
      Application.countDocuments(),
      Application.countDocuments({ status: APPLICATION_STATUSES.ENROLLED }),
      Commission.countDocuments({ status: COMMISSION_STATUSES.PENDING }),
      Commission.aggregate([
        { $match: { status: COMMISSION_STATUSES.PAID } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      // MOU expiring within 30 days
      MainAgent.find({
        status: AGENT_STATUSES.ACTIVE,
        mouExpiryDate: {
          $gte: new Date(),
          $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      }).select('contactPersonName companyName email mouExpiryDate tier').lean({ virtuals: true }),

      Application.find()
        .populate('mainAgentId', 'contactPersonName companyName')
        .populate('subAgentId', 'fullName')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const conversionRate =
      totalApplications > 0
        ? ((enrolledApplications / totalApplications) * 100).toFixed(1)
        : 0;

    const [topAgents, statusBreakdown, monthlyEnrollments] = await Promise.all([
      MainAgent.aggregate([
      { $match: { status: AGENT_STATUSES.ACTIVE } },
      {
        $lookup: {
          from: 'applications',
          localField: '_id',
          foreignField: 'mainAgentId',
          as: 'apps',
        },
      },
      {
        $project: {
          contactPersonName: 1,
          companyName: 1,
          tier: 1,
          agentVariant: 1,
          enrolledCount: {
            $size: {
              $filter: {
                input: '$apps',
                as: 'app',
                cond: { $eq: ['$$app.status', APPLICATION_STATUSES.ENROLLED] },
              },
            },
          },
          totalCount: { $size: '$apps' },
        },
      },
      {
        $addFields: {
          conversionRate: {
            $cond: [
              { $gt: ['$totalCount', 0] },
              { $round: [{ $multiply: [{ $divide: ['$enrolledCount', '$totalCount'] }, 100] }, 1] },
              0,
            ],
          },
        },
      },
      { $sort: { enrolledCount: -1, totalCount: -1 } },
      { $limit: 10 },
    ]),
      getStatusBreakdown(),
      getMonthlyEnrollments(),
    ]);

    res.json({
      success: true,
      data: {
        kpis: {
          totalMainAgents,
          activeMainAgents,
          pendingApprovals,
          totalSubAgents,
          totalApplications,
          enrolledApplications,
          conversionRate: parseFloat(conversionRate),
          pendingCommissions,
          totalCommissionPaid: paidCommissionsAgg[0]?.total || 0,
          commissionsPaidCount: paidCommissionsAgg[0]?.count || 0,
        },
        mouExpiringAgents,
        recentApplications,
        topAgents,
        statusBreakdown,
        monthlyEnrollments,
      },
    });
  } catch (err) { next(err); }
};

// ─── GET /api/dashboard/geo ───────────────────────────────────
// Data for Mapbox world map — agents and commissions by country
exports.getGeographicData = async (req, res, next) => {
  try {
    const [agentsByCountry, commissionsByCountry, appsByCountry] = await Promise.all([
      MainAgent.aggregate([
        { $match: { status: AGENT_STATUSES.ACTIVE } },
        {
          $group: {
            _id: '$country',
            agentCount: { $sum: 1 },
            tiers: { $push: '$tier' },
          },
        },
        { $sort: { agentCount: -1 } },
      ]),

      Commission.aggregate([
        { $match: { status: COMMISSION_STATUSES.PAID } },
        {
          $lookup: {
            from: 'mainagents',
            localField: 'mainAgentId',
            foreignField: '_id',
            as: 'agent',
          },
        },
        { $unwind: '$agent' },
        {
          $group: {
            _id: '$agent.country',
            totalCommission: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { totalCommission: -1 } },
      ]),

      Application.aggregate([
        {
          $lookup: {
            from: 'mainagents',
            localField: 'mainAgentId',
            foreignField: '_id',
            as: 'agent',
          },
        },
        { $unwind: '$agent' },
        {
          $group: {
            _id: '$agent.country',
            totalApplications: { $sum: 1 },
            enrolled: {
              $sum: { $cond: [{ $eq: ['$status', APPLICATION_STATUSES.ENROLLED] }, 1, 0] },
            },
          },
        },
        {
          $addFields: {
            conversionRate: {
              $cond: [
                { $gt: ['$totalApplications', 0] },
                { $multiply: [{ $divide: ['$enrolled', '$totalApplications'] }, 100] },
                0,
              ],
            },
          },
        },
        { $sort: { totalApplications: -1 } },
      ]),
    ]);

    // Merge by country for the map
    const countryMap = {};
    agentsByCountry.forEach(({ _id: country, agentCount, tiers }) => {
      if (!country) return;
      countryMap[country] = { country, agentCount, tiers };
    });
    commissionsByCountry.forEach(({ _id: country, totalCommission, count }) => {
      if (!country) return;
      if (!countryMap[country]) countryMap[country] = { country, agentCount: 0 };
      countryMap[country].totalCommission = totalCommission;
      countryMap[country].commissionsCount = count;
    });
    appsByCountry.forEach(({ _id: country, totalApplications, enrolled, conversionRate }) => {
      if (!country) return;
      if (!countryMap[country]) countryMap[country] = { country, agentCount: 0 };
      countryMap[country].totalApplications = totalApplications;
      countryMap[country].enrolledApplications = enrolled;
      countryMap[country].conversionRate = parseFloat(conversionRate.toFixed(1));
    });

    res.json({
      success: true,
      data: Object.values(countryMap),
    });
  } catch (err) { next(err); }
};

// ─── GET /api/dashboard/agent-performance ────────────────────
// Top performing agents for admin table
exports.getAgentPerformance = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.country) filter.country = new RegExp(escapeRegex(String(req.query.country).trim().slice(0, 80)), 'i');
    if (req.query.tier) filter.tier = req.query.tier;

    const agents = await MainAgent.find({ ...filter, status: AGENT_STATUSES.ACTIVE })
      .select('contactPersonName companyName tier country email agentVariant')
      .lean({ virtuals: true });

    const agentIds = agents.map((a) => a._id);

    const [appStats, commissionStats] = await Promise.all([
      Application.aggregate([
        { $match: { mainAgentId: { $in: agentIds } } },
        {
          $group: {
            _id: '$mainAgentId',
            total: { $sum: 1 },
            enrolled: { $sum: { $cond: [{ $eq: ['$status', APPLICATION_STATUSES.ENROLLED] }, 1, 0] } },
          },
        },
      ]),
      Commission.aggregate([
        { $match: { mainAgentId: { $in: agentIds }, status: COMMISSION_STATUSES.PAID } },
        { $group: { _id: '$mainAgentId', totalPaid: { $sum: '$amount' } } },
      ]),
    ]);

    const appMap = Object.fromEntries(appStats.map((s) => [s._id.toString(), s]));
    const commMap = Object.fromEntries(commissionStats.map((s) => [s._id.toString(), s]));

    const performance = agents
      .map((agent) => {
        const apps = appMap[agent._id.toString()] || { total: 0, enrolled: 0 };
        const comm = commMap[agent._id.toString()] || { totalPaid: 0 };
        return {
          ...agent,
          totalApplications: apps.total,
          enrolledApplications: apps.enrolled,
          conversionRate: apps.total > 0 ? parseFloat(((apps.enrolled / apps.total) * 100).toFixed(1)) : 0,
          totalCommissionPaid: comm.totalPaid,
        };
      })
      .sort((a, b) => b.totalApplications - a.totalApplications);

    res.json({ success: true, data: performance });
  } catch (err) { next(err); }
};
