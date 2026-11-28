import type { Request, Response } from 'express';
import { inject, injectable } from 'tsyringe';
import { userLookupQuerySchema } from '../validators/schemas';
import { UserService } from '../services/UserService';
import { asyncHandler } from '../shared/asyncHandler';
import { parseWithSchema } from '../validators/validate';

@injectable()
export class UserController {
  constructor(@inject(UserService) private readonly users: UserService) {}

  lookup = asyncHandler(async (req: Request, res: Response) => {
    const query = parseWithSchema(userLookupQuerySchema, req.query);
    const user = await this.users.lookupByEmail(query.email);
    res.json({ user });
  });
}
