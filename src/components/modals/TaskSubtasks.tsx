import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, Plus } from 'lucide-react';
import api from '../../lib/api';
import { showToast } from '../../lib/toast';
import Button from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';

type Subtask = {
    _id: string;
    title: string;
    isCompleted: boolean;
    required?: boolean;
    assigneeId?: { _id: string; name: string } | null;
    dueDate?: string | null;
};

type Draft = { title: string; assigneeId: string; dueDate: string; required: boolean };
const emptyDraft: Draft = { title: '', assigneeId: '', dueDate: '', required: true };

export default function TaskSubtasks({
    taskId, projectId, currentUserId, subtasks, permissions,
}: {
    taskId: string;
    projectId: string;
    currentUserId?: string;
    subtasks: Subtask[];
    permissions?: { canManage: boolean; canCompleteOwn: boolean };
}) {
    const client = useQueryClient();
    const [editor, setEditor] = useState<{ id?: string; draft: Draft }>();
    const [removing, setRemoving] = useState<Subtask>();
    const { data: members = [], isLoading: membersLoading } = useQuery({
        queryKey: ['projectMembers', projectId],
        queryFn: async () => (await api.get(`/projects/${projectId}/members`)).data,
        enabled: Boolean(editor && projectId && permissions?.canManage),
    });

    const subtaskMutation = useMutation({
        mutationFn: (request: {
            action: 'save' | 'toggle' | 'remove'; id?: string; draft?: Draft; isCompleted?: boolean;
        }) => {
            const path = `/tasks/${taskId}/subtasks`;
            if (request.action === 'toggle') {
                return api.patch(`${path}/${request.id}/toggle`, { isCompleted: request.isCompleted });
            }
            if (request.action === 'remove') return api.delete(`${path}/${request.id}`);
            const draft = request.draft!;
            const fields = { ...draft, assigneeId: draft.assigneeId || null, dueDate: draft.dueDate || null };
            return request.id ? api.patch(`${path}/${request.id}`, fields) : api.post(path, fields);
        },
        onSuccess: (_, request) => {
            for (const key of ['task', 'taskActivity', 'projectTasks', 'mySubtasks', 'myTasks', 'kanbanBoard', 'notifications']) {
                client.invalidateQueries({ queryKey: [key] });
            }
            if (request.action === 'save') setEditor(undefined);
            if (request.action === 'remove') setRemoving(undefined);
        },
        onError: (error: any) => {
            if (error.response?.status === 409) client.invalidateQueries({ queryKey: ['task', taskId] });
            showToast.error(error.response?.data?.error || 'Could not update subtask');
        },
    });

    const completed = subtasks.filter((subtask) => subtask.isCompleted).length;
    const changeDraft = (values: Partial<Draft>) => {
        setEditor((current) => current && { ...current, draft: { ...current.draft, ...values } });
    };
    const save = (event: FormEvent) => {
        event.preventDefault();
        if (editor?.draft.title.trim()) subtaskMutation.mutate({ action: 'save', ...editor });
    };

    return (
        <section aria-label="Subtasks" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                    <CheckSquare className="h-4 w-4" /> Subtasks
                </h3>
                {subtasks.length > 0 && <span className="text-xs text-gray-600">{completed} of {subtasks.length} complete</span>}
            </div>
            <ul className="space-y-2">
                {subtasks.map((subtask) => {
                    const ownsSubtask = subtask.assigneeId?._id === currentUserId && Boolean(currentUserId);
                    const canComplete = (permissions?.canCompleteOwn && ownsSubtask) ||
                        (permissions?.canManage && (!subtask.assigneeId || ownsSubtask));
                    return (
                        <li key={subtask._id} className="flex flex-wrap items-center gap-2 rounded-lg bg-gray-50 p-2">
                            <label className="flex min-w-0 flex-1 items-start gap-2">
                                <input type="checkbox" checked={subtask.isCompleted}
                                    disabled={!canComplete || subtaskMutation.isPending}
                                    onChange={(event) => subtaskMutation.mutate({
                                        action: 'toggle', id: subtask._id, isCompleted: event.target.checked,
                                    })}
                                    className="mt-0.5 h-4 w-4 rounded border-gray-300" />
                                <span>
                                    <span className={`block text-sm ${subtask.isCompleted ? 'text-gray-500 line-through' : 'text-gray-900'}`}>
                                        {subtask.title}
                                    </span>
                                    <span className="block text-xs text-gray-600">
                                        {subtask.assigneeId?.name || 'Unassigned'}
                                        {' · '}{subtask.required === false ? 'Optional' : 'Required'}
                                        {subtask.dueDate && ` · Due ${new Date(subtask.dueDate).toLocaleDateString(undefined, { timeZone: 'UTC' })}`}
                                    </span>
                                </span>
                            </label>
                            {permissions?.canManage && (
                                <div className="flex items-center gap-3 text-xs">
                                    <button type="button" className="text-blue-700" disabled={subtaskMutation.isPending}
                                        aria-label={`Edit ${subtask.title}`}
                                        onClick={() => setEditor({
                                            id: subtask._id,
                                            draft: { title: subtask.title, assigneeId: subtask.assigneeId?._id ?? '',
                                                dueDate: subtask.dueDate?.slice(0, 10) ?? '', required: subtask.required !== false },
                                        })}>Edit</button>
                                    <button type="button" className="text-red-700" disabled={subtaskMutation.isPending}
                                        aria-label={`Remove ${subtask.title}`} onClick={() => setRemoving(subtask)}>Remove</button>
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
            {!subtasks.length && !editor && <p className="text-sm text-gray-500">No subtasks yet.</p>}
            {permissions?.canManage && !editor && (
                <Button variant="secondary" size="sm" onClick={() => setEditor({ draft: emptyDraft })}>
                    <Plus className="mr-1 h-4 w-4" /> Add subtask
                </Button>
            )}
            {permissions?.canManage && editor && (
                <form onSubmit={save} className="space-y-3 rounded-lg border border-gray-200 p-3">
                    <label className="block text-sm text-gray-700">
                        Subtask title
                        <input value={editor.draft.title} onChange={(event) => changeDraft({ title: event.target.value })}
                            required maxLength={200} className="mt-1 w-full rounded border border-gray-300 px-2 py-1.5" />
                    </label>
                    <div className="grid gap-2 sm:grid-cols-2">
                        <label className="text-sm text-gray-700">
                            Subtask owner
                            <select value={editor.draft.assigneeId} disabled={membersLoading}
                                onChange={(event) => changeDraft({ assigneeId: event.target.value })}
                                className="mt-1 block w-full rounded border border-gray-300 px-2 py-1.5">
                                <option value="">Unassigned</option>
                                {members.filter((member: any) =>
                                    ['PROJECT_ADMIN', 'CONTRIBUTOR'].includes(member.projectRole) && member.isActive !== false && member.role !== 'Client')
                                    .map((member: any) => <option key={member._id} value={member._id}>{member.name}</option>)}
                            </select>
                        </label>
                        <label className="text-sm text-gray-700">
                            Subtask due date
                            <input type="date" value={editor.draft.dueDate}
                                onChange={(event) => changeDraft({ dueDate: event.target.value })}
                                className="mt-1 block w-full rounded border border-gray-300 px-2 py-1.5" />
                        </label>
                    </div>
                    <label className="flex items-center gap-2 text-sm text-gray-700">
                        <input type="checkbox" checked={editor.draft.required}
                            onChange={(event) => changeDraft({ required: event.target.checked })} />
                        Required before parent review
                    </label>
                    <div className="flex gap-2">
                        <Button type="submit" size="sm" disabled={subtaskMutation.isPending || membersLoading || !editor.draft.title.trim()}>
                            {editor.id ? 'Save subtask' : 'Create subtask'}
                        </Button>
                        <Button type="button" variant="secondary" size="sm" onClick={() => setEditor(undefined)}>Cancel</Button>
                    </div>
                </form>
            )}
            <ConfirmDialog isOpen={Boolean(removing)} title="Remove subtask"
                message={`Remove "${removing?.title || ''}" from this task?`} variant="danger"
                isLoading={subtaskMutation.isPending} onClose={() => setRemoving(undefined)}
                onConfirm={() => removing && subtaskMutation.mutate({ action: 'remove', id: removing._id })} />
        </section>
    );
}
