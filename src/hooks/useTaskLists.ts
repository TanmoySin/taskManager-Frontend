import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export type TaskList = { _id: string; name: string; position: number };

export function useTaskLists(projectId?: string, enabled = true) {
    return useQuery({
        queryKey: ['taskLists', projectId],
        queryFn: async () => (await api.get<TaskList[]>('/tasklists', { params: { projectId } })).data,
        enabled: Boolean(projectId) && enabled,
    });
}
