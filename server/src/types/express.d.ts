import type { Types } from 'mongoose';

// Shape of the logged-in user attached to req.user by auth middleware
export interface AuthenticatedUser {
  readonly _id: Types.ObjectId;
  readonly name: string;
  readonly email: string;
}

// Tell Express that req.user may be present on incoming requests
declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export {};
