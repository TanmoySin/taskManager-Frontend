import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import { showToast } from '../../lib/toast';
import type { TaskList } from '../../hooks/useTaskLists';
import Button from './Button';

export default function ProjectTaskSettings({ projectId, lists, defaultReviewerId, members }: {
    projectId: string;
    lists: TaskList[];
    defaultReviewerId?: string | null;
    members: Array<{ userId?: { _id: string; name: string; role: string }; role: string }>;
}) {
    const [editing, setEditing] = useState<string>();
    const [name, setName] = useState('');
    const client = useQueryClient();
    const saveList = useMutation({
        mutationFn: async () => {
            if (editing) await api.patch(`/tasklists/${editing}`, { name: name.trim() });
            else await api.post('/tasklists', { projectId, name: name.trim() });
        },
        onSuccess: () => {
            client.invalidateQueries({ queryKey: ['taskLists', projectId] });
            client.invalidateQueries({ queryKey: ['projectTasks', projectId] });
            client.invalidateQueries({ queryKey: ['task'] });
            setEditing(undefined);
            setName('');
        },
        onError: (error: any) => showToast.error(error.response?.data?.error || 'Could not save task list'),
    });
    const saveReviewer = useMutation({
        mutationFn: (reviewerId: string | null) => api.patch(`/projects/${projectId}/default-reviewer`, { reviewerId }),
        onSuccess: () => {
            client.invalidateQueries({ queryKey: ['project', projectId] });
            client.invalidateQueries({ queryKey: ['projects'] });
            client.invalidateQueries({ queryKey: ['task'] });
            showToast.success('Default reviewer updated');
        },
        onError: (error: any) => showToast.error(error.response?.data?.error || 'Could not update the default reviewer'),
    });
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (name.trim()) saveList.mutate();
    };

    return (
        <details className="rounded-lg border border-gray-200 bg-white p-4">
            <summary className="cursor-pointer text-sm font-medium text-gray-800">Task lists and review settings</summary>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
                <form onSubmit={submit} className="space-y-2">
                    <label className="block text-sm text-gray-700">
                        {editing ? 'Rename task list' : 'New task list'}
                        <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={100}
                            className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 text-sm" />
                    </label>
                    <div className="flex flex-wrap gap-2">
                        <Button type="submit" size="sm" disabled={!name.trim() || saveList.isPending}>
                            {editing ? 'Save name' : 'Add task list'}
                        </Button>
                        {editing && <Button type="button" size="sm" variant="secondary"
                            onClick={() => { setEditing(undefined); setName(''); }}>Cancel</Button>}
                    </div>
                    {lists.length > 0 && (
                        <ul className="divide-y divide-gray-100 text-sm">
                            {lists.map((list) => (
                                <li key={list._id} className="flex items-center justify-between gap-2 py-1">
                                    <span>{list.name}</span>
                                    <button type="button" className="text-blue-700"
                                        aria-label={`Rename ${list.name}`}
                                        onClick={() => { setEditing(list._id); setName(list.name); }}>Rename</button>
                                </li>
                            ))}
                        </ul>
                    )}
                </form>
                <label className="block text-sm text-gray-700">
                    Default reviewer
                    <select value={saveReviewer.isPending ? saveReviewer.variables ?? '' : defaultReviewerId ?? ''}
                        disabled={saveReviewer.isPending} onChange={(event) => saveReviewer.mutate(event.target.value || null)}
                        className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 text-sm">
                        <option value="">Choose per task</option>
                        {members.filter((member) => member.userId && member.userId.role !== 'Client' &&
                            ['CONTRIBUTOR', 'PROJECT_ADMIN'].includes(member.role)).map((member) => (
                            <option key={member.userId!._id} value={member.userId!._id}>{member.userId!.name}</option>
                        ))}
                    </select>
                </label>
            </div>
        </details>
    );
}
