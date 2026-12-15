import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface User {
  id: string;
  email: string;
  name: string;
  role: "Administrator" | "Manager" | "Employee" | "Client";
  isEmailVerified: boolean;
  avatarUrl?: string;
  createdAt?: string;
}

export interface SessionStatus {
  isActive: boolean;
  idleTimeRemaining: number;
  absoluteTimeRemaining: number;
  lastActivity: number;
  createdAt: number;
  expiresAt: number;
  warningAt: number;
  serverTime: number;
  canExtend: boolean;
}

type SessionInfo = SessionStatus & { receivedAt: number };

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  sessionInfo: SessionInfo | null;
  isCheckingSession: boolean;
}

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  sessionInfo: null,
  isCheckingSession: false,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setSession: (
      state,
      action: PayloadAction<{
        user: User;
        sessionInfo?: SessionInfo;
      }>
    ) => {
      state.user = action.payload.user;
      state.sessionInfo = action.payload.sessionInfo || null;
      state.isAuthenticated = true;
    },
    updateSessionInfo: (state, action: PayloadAction<SessionInfo>) => {
      if (!state.isAuthenticated || (state.sessionInfo?.serverTime ?? 0) > action.payload.serverTime) return;
      state.sessionInfo = action.payload;
    },
    updateProfile: (state, action: PayloadAction<User>) => {
      if (state.isAuthenticated && (!state.user?.id || state.user.id === action.payload.id)) {
        state.user = action.payload;
      }
    },
    setCheckingSession: (state, action: PayloadAction<boolean>) => {
      state.isCheckingSession = action.payload;
    },
    logout: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.sessionInfo = null;
      state.isCheckingSession = false;
    },
  },
});

export const { setSession, updateSessionInfo, updateProfile, setCheckingSession, logout } =
  authSlice.actions;
export default authSlice.reducer;
