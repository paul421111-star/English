import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { AuthResponse, UserProfile } from "@shared/types";
import { apiRequest, ApiError, jsonBody } from "@/api/client";
import { useTheme } from "@/hooks/useTheme";

interface LoginInput {
  email: string;
  password: string;
}

interface RegisterInput extends LoginInput {
  displayName: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<UserProfile>;
  register: (input: RegisterInput) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<UserProfile | null>;
  setUser: (user: UserProfile | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchCurrentUser(): Promise<UserProfile | null> {
  try {
    const data = await apiRequest<AuthResponse>("/auth/me");
    return data.user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 60_000,
  });
  const user = query.data ?? null;
  useTheme(user?.theme ?? "system");

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading: query.isLoading,
      login: async (input) => {
        const data = await apiRequest<AuthResponse>("/auth/login", {
          method: "POST",
          body: jsonBody(input),
        });
        queryClient.setQueryData(["auth", "me"], data.user);
        return data.user;
      },
      register: async (input) => {
        const data = await apiRequest<AuthResponse>("/auth/register", {
          method: "POST",
          body: jsonBody(input),
        });
        queryClient.setQueryData(["auth", "me"], data.user);
        return data.user;
      },
      logout: async () => {
        await apiRequest<void>("/auth/logout", { method: "POST" });
        queryClient.clear();
        queryClient.setQueryData(["auth", "me"], null);
      },
      refreshUser: async () => {
        const next = await fetchCurrentUser();
        queryClient.setQueryData(["auth", "me"], next);
        return next;
      },
      setUser: (next) => queryClient.setQueryData(["auth", "me"], next),
    }),
    [query.isLoading, queryClient, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
