import { get, post } from "./client";
import type { User } from "./types";

export const login = (email: string, password: string) => post<{ token: string; user: User }>("/auth/login", { email, password });
export const fetchMe = () => get<User>("/auth/me");
