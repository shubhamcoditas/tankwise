import type { FastifyReply, FastifyRequest } from "fastify";
import { forbidden, HttpError } from "./errors.js";

export type Role = "admin" | "planner" | "operations" | "commercial" | "viewer";

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: Role;
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: AuthUser;
    user: AuthUser;
  }
}

export async function authenticate(req: FastifyRequest, _reply: FastifyReply) {
  try {
    await req.jwtVerify();
  } catch {
    throw new HttpError(401, "unauthorized", "Sign in to continue");
  }
}

/** Throws 403 unless the signed-in user has one of the roles. Admins always pass. */
export function requireRole(req: FastifyRequest, ...roles: Role[]) {
  if (req.user.role === "admin") return;
  if (!roles.includes(req.user.role)) throw forbidden();
}
