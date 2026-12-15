import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import api from "../lib/api";
import { updateSessionInfo, setCheckingSession, type SessionStatus } from "../store/authSlice";

export async function readSessionStatus(extend = false) {
  const { data } = extend ? await api.post<SessionStatus>("/auth/session/extend") : await api.get<SessionStatus>("/auth/session-status");
  return { ...data, receivedAt: Date.now() };
}

export const useSessionMonitor = () => {
  const dispatch = useAppDispatch();
  const { isAuthenticated, sessionInfo } = useAppSelector((state) => state.auth);

  useEffect(() => {
    if (!isAuthenticated) return;
    let canceled = false;
    const refresh = async () => {
      try {
        const status = await readSessionStatus();
        if (!canceled) dispatch(updateSessionInfo(status));
      } catch {
        // The API interceptor handles expired sessions. A network failure can be retried on the next poll.
      } finally {
        if (!canceled) dispatch(setCheckingSession(false));
      }
    };
    void refresh();
    const interval = window.setInterval(refresh, 30000);
    return () => { canceled = true; window.clearInterval(interval); };
  }, [dispatch, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !sessionInfo?.receivedAt) return;
    const remaining = sessionInfo.receivedAt + sessionInfo.expiresAt - sessionInfo.serverTime - Date.now();
    if (!Number.isFinite(remaining)) return;
    let canceled = false;
    const expiryCheck = window.setTimeout(async () => {
      try {
        const status = await readSessionStatus();
        if (!canceled) dispatch(updateSessionInfo(status));
      } catch {
        // A 401 is handled by the API interceptor.
      }
    }, Math.max(0, remaining) + 250);
    return () => { canceled = true; window.clearTimeout(expiryCheck); };
  }, [dispatch, isAuthenticated, sessionInfo]);
};
