import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import { showToast } from '../../lib/toast';
import { isReviewStatus, taskStatuses } from '../../lib/taskViews';
import Button from './Button';

const inputClass = 'rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm';

export type SavedViewFilters = {
    search: string;
    status: string;
    priority: string;
    owner: string;
    taskList: string;
    due: string;
    attention: string;
    sort: string;
    grouped: boolean;
    customField?: string;
    customValue?: string;
};

type SavedView = { _id: string; name: string; filters: SavedViewFilters };

export function SavedTaskViews({ projectId, userId, filters, onApply }: {
    projectId: string;
    userId: string;
    filters: SavedViewFilters;
    onApply: (filters: SavedViewFilters) => void;
}) {
    const [name, setName] = useState('');
    const [viewId, setViewId] = useState('');
    const client = useQueryClient();
    const url = `/projects/${projectId}/task-views`;
    const key = ['savedTaskViews', projectId, userId];
    const views = useQuery({ queryKey: key, queryFn: async () => (await api.get<SavedView[]>(url)).data });
    const save = useMutation({
        mutationFn: async () => (await api.post<SavedView>(url, { name: name.trim(), filters })).data,
        onSuccess: (view) => {
            client.setQueryData<SavedView[]>(key, (current = []) => [...current, view]);
            setViewId(view._id);
            setName('');
            void client.invalidateQueries({ queryKey: key });
            showToast.success('View saved');
        },
        onError: (error: any) => showToast.error(error.response?.data?.error || 'Could not save view'),
    });
    const remove = useMutation({
        mutationFn: () => api.delete(`${url}/${viewId}`),
        onSuccess: () => {
            setViewId('');
            void client.invalidateQueries({ queryKey: key });
            showToast.success('View deleted');
        },
        onError: (error: any) => showToast.error(error.response?.data?.error || 'Could not delete view'),
    });
    const selected = views.data?.find((view) => view._id === viewId);

    return (
        <form className="flex flex-wrap items-center gap-2 border-t border-gray-200 pt-3" onSubmit={(event) => {
            event.preventDefault();
            if (name.trim() && !save.isPending) save.mutate();
        }}>
            <select aria-label="My saved views" value={viewId} onChange={(event) => setViewId(event.target.value)}
                disabled={views.isPending || remove.isPending} className={inputClass}>
                <option value="">My saved views</option>
                {views.data?.map((view) => <option key={view._id} value={view._id}>{view.name}</option>)}
            </select>
            <Button type="button" size="sm" variant="secondary" disabled={!selected} onClick={() => selected && onApply(selected.filters)}>Apply view</Button>
            <Button type="button" size="sm" variant="secondary" disabled={!selected || remove.isPending} onClick={() => remove.mutate()}>Delete view</Button>
            <input aria-label="View name" placeholder="Name current view" maxLength={80} value={name}
                onChange={(event) => setName(event.target.value)} className={inputClass} />
            <Button type="submit" size="sm" variant="secondary" disabled={!name.trim()} isLoading={save.isPending}>Save view</Button>
            {views.isError && <span role="status" className="text-sm text-red-700">Could not load saved views.</span>}
        </form>
    );
}

type BulkField = 'assigneeId' | 'priority' | 'status';
type BulkResult = { id: string; title?: string; status: 'updated' | 'unchanged' | 'skipped'; reason?: string };

export function ProjectBulkActions({ projectId, selected, members, onClear, onResults }: {
    projectId: string;
    selected: string[];
    members: { userId?: { _id: string; name: string; isActive?: boolean } }[];
    onClear: () => void;
    onResults: (ids: string[]) => void;
}) {
    const [field, setField] = useState<BulkField>('assigneeId');
    const [value, setValue] = useState('');
    const client = useQueryClient();
    const apply = useMutation({
        mutationFn: async () => (await api.patch<{ results: BulkResult[] }>(`/projects/${projectId}/tasks/bulk`, {
            taskIds: selected, field, value: value === 'unassigned' ? null : value,
        })).data.results,
        onSuccess: (results) => {
            onResults(results.filter((result) => result.status !== 'skipped').map((result) => result.id));
            for (const key of ['projectTasks', 'projectStats', 'myTasks', 'myActiveTasks', 'task',
                'taskActivity', 'kanbanBoard', 'notifications', 'myReviews']) {
                void client.invalidateQueries({ queryKey: [key] });
            }
        },
        onError: (error: any) => showToast.error(error.response?.data?.error || 'Could not update the selected tasks'),
    });
    if (!selected.length && !apply.data) return null;
    const results = apply.data;

    return (
        <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm">
            {selected.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{selected.length} selected</span>
                    <select aria-label="Bulk field" value={field} disabled={apply.isPending}
                        onChange={(event) => { setField(event.target.value as BulkField); setValue(''); }} className={inputClass}>
                        <option value="assigneeId">Owner</option>
                        <option value="priority">Priority</option>
                        <option value="status">Status</option>
                    </select>
                    <select aria-label="Bulk value" value={value} disabled={apply.isPending}
                        onChange={(event) => setValue(event.target.value)} className={inputClass}>
                        <option value="">Choose a value</option>
                        {field === 'assigneeId' && <>
                            <option value="unassigned">Unassigned</option>
                            {members.map((member) => member.userId).filter((member) => member && member.isActive !== false)
                                .map((member) => member && <option key={member._id} value={member._id}>{member.name}</option>)}
                        </>}
                        {field === 'priority' && ['Low', 'Medium', 'High', 'Urgent'].map((priority) =>
                            <option key={priority} value={priority.toUpperCase()}>{priority}</option>)}
                        {field === 'status' && taskStatuses.filter(([status]) => !isReviewStatus(status) && status !== 'CANCELED')
                            .map(([status, label]) => <option key={status} value={status}>{label}</option>)}
                    </select>
                    <Button size="sm" onClick={() => apply.mutate()} disabled={!value} isLoading={apply.isPending}>Apply to selected</Button>
                    <Button size="sm" variant="secondary" onClick={onClear} disabled={apply.isPending}>Clear selection</Button>
                </div>
            )}
            {results && <div role="status" className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                    <span>{results.filter((result) => result.status === 'updated').length} updated · {results.filter((result) => result.status === 'unchanged').length} unchanged · {results.filter((result) => result.status === 'skipped').length} skipped</span>
                    <button type="button" className="text-blue-700 underline" onClick={() => apply.reset()}>Dismiss results</button>
                </div>
                <details open={results.some((result) => result.reason)}>
                    <summary className="cursor-pointer text-blue-700">Task results</summary>
                    <ul className="list-disc pl-5">
                        {results.map((result) => <li key={result.id}>
                            {result.title || 'Unavailable task'} · {result.status}{result.reason && ` · ${result.reason}`}
                        </li>)}
                    </ul>
                </details>
            </div>}
        </div>
    );
}
