import jwt from 'jsonwebtoken';
import { validateId, HttpError } from '../services/communityService.js';
export function auth(secret, required = true) {
    return (req, res, next) => {
        const header = req.get('Authorization');
        if (!header && !required)
            return next();
        try {
            if (!header?.startsWith('Bearer '))
                throw new Error();
            const payload = jwt.verify(header.slice(7), secret, { algorithms: ['HS256'] });
            req.user = { id: validateId(payload.sub) };
            next();
        }
        catch {
            next(new HttpError(401, 'Valid login token required'));
        }
    };
}
