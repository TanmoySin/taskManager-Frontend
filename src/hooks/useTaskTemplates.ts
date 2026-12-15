import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

export type TaskTemplate = {
    _id: string;
    name: string;
    title: string;
    description?: string;
    priority: string;
    taskListId?: string | null;
    requiredSubtasks: string[];
};

export const taskTemplatesKey = (projectId?: string) => ['taskTemplates', projectId];
export const taskTemplatesPath = (projectId?: string) => `/projects/${projectId}/task-templates`;

export function useTaskTemplates(projectId: string | undefined, userId: string | undefined, enabled: boolean) {
    return useQuery({
        queryKey: [...taskTemplatesKey(projectId), userId],
        queryFn: async () => (await api.get<TaskTemplate[]>(taskTemplatesPath(projectId))).data,
        enabled: Boolean(projectId && userId && enabled),
    });
}
