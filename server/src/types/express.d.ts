// Shape of the logged-in user attached to req.user by auth middleware
export interface AuthenticatedUser {
  readonly id: string;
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
