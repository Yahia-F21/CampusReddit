import { Router } from 'express';
import { auth } from '../middleware/auth.js';
export const wrap = fn => (req, res, next) => Promise.resolve().then(() => fn(req, res)).catch(next);
export function communityRouter(service, secret) {
    const router = Router();
    const required = auth(secret), optional = auth(secret, false);
    router.get('/', optional, wrap(async (req, res) => res.json(await service.list(req.user?.id, req.query.joined === 'true'))));
    router.post('/', required, wrap(async (req, res) => res.status(201).json(await service.create(req.body, req.user.id))));
    router.get('/:id', optional, wrap(async (req, res) => res.json(await service.detail(req.params.id, req.user?.id))));
    router.put('/:id/membership', required, wrap(async (req, res) => res.json(await service.join(req.params.id, req.user.id))));
    router.delete('/:id/membership', required, wrap(async (req, res) => res.json(await service.leave(req.params.id, req.user.id))));
    router.get('/:id/posts', optional, wrap(async (req, res) => res.json(await service.posts(req.params.id, req.query))));
    router.delete('/:id/moderation/:type/:itemId', required, wrap(async (req, res) => res.json(await service.moderate(req.params.id, req.params.type, req.params.itemId, req.user.id))));
    return router;
}
