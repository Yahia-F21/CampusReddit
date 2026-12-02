const { Router } = require('express');
const { optionalAuth, requireAuth } = require('../middleware/authMiddleware');
const { communityService } = require('../services/communityService');

const router = Router();

const wrap = (fn) => (req, res, next) =>
  Promise.resolve()
    .then(() => fn(req, res))
    .catch(next);

router.get(
  '/communities',
  optionalAuth,
  wrap(async (req, res) =>
    res.json(await communityService.list(req.user?.id, req.query.joined === 'true'))
  )
);

router.post(
  '/communities',
  requireAuth,
  wrap(async (req, res) =>
    res.status(201).json(await communityService.create(req.body, req.user.id))
  )
);

router.get(
  '/communities/:id',
  optionalAuth,
  wrap(async (req, res) =>
    res.json(await communityService.detail(req.params.id, req.user?.id))
  )
);

router.put(
  '/communities/:id/membership',
  requireAuth,
  wrap(async (req, res) =>
    res.json(await communityService.join(req.params.id, req.user.id))
  )
);

router.delete(
  '/communities/:id/membership',
  requireAuth,
  wrap(async (req, res) =>
    res.json(await communityService.leave(req.params.id, req.user.id))
  )
);

router.get(
  '/communities/:id/posts',
  optionalAuth,
  wrap(async (req, res) =>
    res.json(await communityService.posts(req.params.id, req.query))
  )
);

router.post(
  '/communities/:id/posts',
  requireAuth,
  wrap(async (req, res) =>
    res.status(201).json(await communityService.createPost(req.params.id, req.body, req.user.id))
  )
);

router.delete(
  '/communities/:id/moderation/:type/:itemId',
  requireAuth,
  wrap(async (req, res) =>
    res.json(
      await communityService.moderate(
        req.params.id,
        req.params.type,
        req.params.itemId,
        req.user.id
      )
    )
  )
);

module.exports = router;
