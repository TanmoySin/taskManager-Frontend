import { useQuery } from "@tanstack/react-query";
import api from "../lib/api";
import { useAppSelector } from "../store/hooks";

export const useNotifications = () => {
  const userId = useAppSelector((state) => state.auth.user?.id);
  return useQuery({
    queryKey: ["notifications", "list", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const response = await api.get("/notifications");
      return response.data;
    },
    refetchInterval: 30000,
  });
};

export const useUnreadCount = () => {
  const userId = useAppSelector((state) => state.auth.user?.id);
  return useQuery({
    queryKey: ["notifications", "unread-count", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const response = await api.get("/notifications/unread-count");
      return response.data.count;
    },
    refetchInterval: 30000,
  });
};
