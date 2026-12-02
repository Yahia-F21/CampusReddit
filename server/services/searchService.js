const User = require('../models/User');
const Community = require('../models/Community');
const Membership = require('../models/Membership');

const VALID_TYPES = ['all', 'users', 'communities'];

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const searchAll = async ({ q, type = 'all', page = 1, limit = 10 }) => {
  const cleanType = typeof type === 'string' ? type.trim().toLowerCase() : 'all';
  if (!VALID_TYPES.includes(cleanType)) {
    throw createHttpError(400, 'Search type must be one of: all, users, communities');
  }

  const cleanQuery = typeof q === 'string' ? q.trim() : '';
  if (cleanQuery.length > 100) {
    throw createHttpError(400, 'Search query cannot exceed 100 characters');
  }

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (parsedPage - 1) * parsedLimit;

  const emptyBucket = {
    items: [],
    total: 0,
    page: parsedPage,
    limit: parsedLimit,
    totalPages: 0,
  };

  if (!cleanQuery) {
    return {
      query: '',
      type: cleanType,
      page: parsedPage,
      limit: parsedLimit,
      users: { ...emptyBucket },
      communities: { ...emptyBucket },
    };
  }

  const regex = new RegExp(escapeRegex(cleanQuery), 'i');

  const [usersResult, communitiesResult] = await Promise.all([
    cleanType === 'all' || cleanType === 'users'
      ? (async () => {
          const filter = { $or: [{ username: regex }, { bio: regex }] };
          const [items, total] = await Promise.all([
            User.find(filter)
              .select('_id username bio avatar role createdAt')
              .sort({ username: 1 })
              .skip(skip)
              .limit(parsedLimit)
              .lean(),
            User.countDocuments(filter),
          ]);
          return {
            items,
            total,
            page: parsedPage,
            limit: parsedLimit,
            totalPages: Math.ceil(total / parsedLimit),
          };
        })()
      : Promise.resolve({ ...emptyBucket }),

    cleanType === 'all' || cleanType === 'communities'
      ? (async () => {
          const filter = {
            $or: [{ name: regex }, { title: regex }, { description: regex }],
          };
          const [items, total] = await Promise.all([
            Community.find(filter)
              .select('_id name slug title description icon membersCount createdAt')
              .sort({ membersCount: -1, name: 1 })
              .skip(skip)
              .limit(parsedLimit)
              .lean(),
            Community.countDocuments(filter),
          ]);

          let countMap = new Map();
          if (items.length > 0) {
            const ids = items.map((item) => item._id);
            const counts = await Membership.aggregate([
              { $match: { communityId: { $in: ids } } },
              { $group: { _id: '$communityId', count: { $sum: 1 } } },
            ]);
            countMap = new Map(counts.map((c) => [String(c._id), c.count]));
          }

          const enrichedItems = items.map((item) => {
            const liveCount = countMap.has(String(item._id))
              ? countMap.get(String(item._id))
              : (item.membersCount ?? 0);
            return {
              ...item,
              membersCount: liveCount,
              memberCount: liveCount,
            };
          });

          return {
            items: enrichedItems,
            total,
            page: parsedPage,
            limit: parsedLimit,
            totalPages: Math.ceil(total / parsedLimit),
          };
        })()
      : Promise.resolve({ ...emptyBucket }),
  ]);

  return {
    query: cleanQuery,
    type: cleanType,
    page: parsedPage,
    limit: parsedLimit,
    users: usersResult,
    communities: communitiesResult,
  };
};

module.exports = {
  searchAll,
};
