import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import { showToast } from '../../lib/toast';
import { taskStatuses } from '../../lib/taskViews';
import Button from './Button';

type Dependency = { id: string; title: string; status: string };
type TimelineTask = Dependency & { dueDate?: string; taskList?: string; dependencies: Dependency[] };
type TaskList = { _id: string; name: string };
type Milestone = {
    _id: string; name: string; targetDate: string; taskListIds: string[]; completedAt?: string | null;
    total: number; done: number; remaining: string[]; blocked: number; missingLists: number; ready: boolean;
};
type Plan = { milestones: Milestone[]; lists: TaskList[]; tasks: TimelineTask[] };
type Draft = { id?: string; name: string; targetDate: string; taskListIds: string[] };
const emptyDraft: Draft = { name: '', targetDate: '', taskListIds: [] };

function displayDate(date: string) {
    return new Date(date).toLocaleDateString(undefined, { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
}

function statusLabel(status: string) {
    return taskStatuses.find(([value]) => value === status)?.[1] ?? status;
}

function TaskLink({ task, onOpenTask }: { task: Dependency; onOpenTask: (id: string) => void }) {
    return (
        <Link to={`/tasks/${task.id}`} onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            onOpenTask(task.id);
        }} className="font-medium text-blue-700 hover:underline">{task.title}</Link>
    );
}

function ProjectTimeline({ plan, onOpenTask }: { plan: Plan; onOpenTask: (id: string) => void }) {
    const days = new Map<string, ReactNode[]>();
    const add = (date: string, item: ReactNode) => {
        const day = date.slice(0, 10);
        if (!days.has(day)) days.set(day, []);
        days.get(day)!.push(item);
    };
    const taskRow = (task: TimelineTask) => (
        <li key={task.id} className="rounded-lg border border-gray-200 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <TaskLink task={task} onOpenTask={onOpenTask} />
                <span className="text-xs text-gray-600">{[task.taskList, statusLabel(task.status)].filter(Boolean).join(' · ')}</span>
            </div>
            {task.dependencies.length > 0 && (
                <ul aria-label="Dependencies" className="mt-2 flex flex-wrap gap-2 text-xs">
                    {task.dependencies.map((dependency) => (
                        <li key={dependency.id} className={`rounded px-2 py-1 ${dependency.status === 'DONE'
                            ? 'bg-gray-100 text-gray-700' : 'bg-amber-50 text-amber-900'}`}>
                            {dependency.status === 'DONE' ? 'Complete' : 'Depends on'}{' '}
                            <TaskLink task={dependency} onOpenTask={onOpenTask} />
                        </li>
                    ))}
                </ul>
            )}
        </li>
    );
    for (const milestone of plan.milestones) {
        add(milestone.targetDate, (
            <li key={milestone._id} className="rounded-lg border border-indigo-200 bg-indigo-50 p-3">
                <a className="font-semibold text-indigo-800 hover:underline" href={`#milestone-${milestone._id}`}>{milestone.name}</a>
                <span className="ml-2 text-xs text-indigo-700">Milestone{milestone.completedAt ? ' · Closed' : ''}</span>
            </li>
        ));
    }
    for (const task of plan.tasks) if (task.dueDate) add(task.dueDate, taskRow(task));
    const undated = plan.tasks.filter((task) => !task.dueDate);

    return (
        <details className="rounded-xl border border-gray-200 bg-white p-4">
            <summary className="cursor-pointer text-sm font-semibold text-gray-900">Project timeline</summary>
            {!days.size && <p className="mt-3 text-sm text-gray-600">No milestones or task deadlines yet.</p>}
            <ol className="mt-4 space-y-4 border-l-2 border-gray-200 pl-4">
                {[...days].sort(([left], [right]) => left.localeCompare(right)).map(([day, items]) => (
                    <li key={day}>
                        <time className="mb-2 block text-sm font-semibold text-gray-800" dateTime={day}>{displayDate(day)}</time>
                        <ul className="space-y-2">{items}</ul>
                    </li>
                ))}
            </ol>
            {undated.length > 0 && (
                <details className="mt-4 rounded-lg border border-gray-200 p-3">
                    <summary className="cursor-pointer text-sm text-gray-800">Tasks without a due date ({undated.length})</summary>
                    <ul className="mt-3 space-y-2">{undated.map(taskRow)}</ul>
                </details>
            )}
        </details>
    );
}

export default function ProjectPlan({ projectId, canManage, today, onOpenTask, onOpenList }: {
    projectId: string; canManage: boolean; today: string;
    onOpenTask: (id: string) => void; onOpenList: (id: string) => void;
}) {
    const [draft, setDraft] = useState<Draft>();
    const queryClient = useQueryClient();
    const path = `/projects/${projectId}`;
    const queryKey = ['projectTasks', projectId, 'plan'];
    const { data: plan, isLoading, isError } = useQuery({
        queryKey,
        queryFn: async () => (await api.get<Plan>(`${path}/plan`)).data,
        refetchInterval: 60000,
    });
    const mutation = useMutation({
        mutationFn: (request: { action: 'save'; draft: Draft } | { action: 'close' | 'reopen'; id: string }) => {
            if (request.action !== 'save') return api.post(`${path}/milestones/${request.id}/${request.action}`);
            const { id, ...fields } = request.draft;
            return id ? api.patch(`${path}/milestones/${id}`, fields) : api.post(`${path}/milestones`, fields);
        },
        onSuccess: (_, request) => {
            queryClient.invalidateQueries({ queryKey });
            if (request.action === 'save') setDraft(undefined);
            showToast.success(request.action === 'close' ? 'Milestone closed' : request.action === 'reopen' ? 'Milestone reopened' : 'Milestone saved');
        },
        onError: (error: any) => {
            if (error.response?.status === 409) queryClient.invalidateQueries({ queryKey });
            showToast.error(error.response?.data?.error || 'Could not update the milestone');
        },
    });

    if (isLoading || !plan) {
        return <section className="rounded-xl border border-gray-200 bg-white p-4" aria-label="Milestones">
            <h2 className="text-sm font-semibold text-gray-900">Milestones</h2>
            <p role="status" className="mt-2 text-sm text-gray-600">{isError ? 'Unable to load the project plan.' : 'Loading project plan…'}</p>
        </section>;
    }
    const byTask = new Map(plan.tasks.map((task) => [task.id, task]));
    const byList = new Map(plan.lists.map((list) => [list._id, list.name]));
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (draft?.name.trim() && draft.targetDate && draft.taskListIds.length) mutation.mutate({ action: 'save', draft });
    };

    return (
        <div className="space-y-4">
            <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4" aria-labelledby="project-milestones">
                <header className="flex flex-wrap items-center justify-between gap-2">
                    <h2 id="project-milestones" className="text-sm font-semibold text-gray-900">Milestones</h2>
                    {canManage && !draft && plan.lists.length > 0 && (
                        <Button type="button" size="sm" onClick={() => setDraft(emptyDraft)}>New milestone</Button>
                    )}
                </header>
                {!plan.milestones.length && !draft && (
                    <p className="text-sm text-gray-600">{canManage && !plan.lists.length ? 'Create a task list before adding a milestone.' : 'No milestones yet.'}</p>
                )}
                {draft && (
                    <form onSubmit={submit} className="space-y-3 rounded-lg border border-gray-200 p-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <label className="text-sm text-gray-700">Milestone name
                                <input required maxLength={120} value={draft.name}
                                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                                    className="mt-1 block w-full rounded border border-gray-300 px-3 py-2" />
                            </label>
                            <label className="text-sm text-gray-700">Target date
                                <input type="date" required value={draft.targetDate}
                                    onChange={(event) => setDraft({ ...draft, targetDate: event.target.value })}
                                    className="mt-1 block w-full rounded border border-gray-300 px-3 py-2" />
                            </label>
                        </div>
                        <fieldset className="flex flex-wrap gap-3">
                            <legend className="mb-1 text-sm font-medium text-gray-800">Linked task lists</legend>
                            {plan.lists.map((list) => (
                                <label key={list._id} className="flex items-center gap-2 text-sm text-gray-700">
                                    <input type="checkbox" checked={draft.taskListIds.includes(list._id)}
                                        onChange={(event) => setDraft({ ...draft, taskListIds: event.target.checked
                                            ? [...draft.taskListIds, list._id] : draft.taskListIds.filter((id) => id !== list._id) })} />
                                    {list.name}
                                </label>
                            ))}
                        </fieldset>
                        <div className="flex gap-2">
                            <Button size="sm" type="submit" disabled={mutation.isPending || !draft.name.trim() ||
                                !draft.targetDate || !draft.taskListIds.length}>{draft.id ? 'Save milestone' : 'Create milestone'}</Button>
                            <Button size="sm" type="button" variant="secondary" onClick={() => setDraft(undefined)}>Cancel</Button>
                        </div>
                    </form>
                )}
                {plan.milestones.map((milestone) => {
                    const overdue = !milestone.completedAt && milestone.targetDate.slice(0, 10) < today;
                    return (
                        <article key={milestone._id} id={`milestone-${milestone._id}`}
                            className="scroll-mt-4 space-y-2 rounded-lg border border-gray-200 p-3 target:border-indigo-500">
                            <header className="flex flex-wrap items-start justify-between gap-2">
                                <div className="space-y-1">
                                    <h3 className="font-semibold text-gray-900">{milestone.name}</h3>
                                    <p className="text-sm text-gray-600">
                                        Target {displayDate(milestone.targetDate)}
                                        {overdue && <span className="ml-2 font-medium text-red-700">Overdue</span>}
                                    </p>
                                </div>
                                <span className="rounded-full bg-gray-100 px-2 py-1 text-xs font-semibold text-gray-800">
                                    {milestone.completedAt ? 'Closed' : milestone.ready ? 'Ready to close' : milestone.total ? 'In progress' : 'No linked tasks yet'}
                                </span>
                            </header>
                            <p className="text-sm text-gray-700">
                                {milestone.done} of {milestone.total} tasks approved
                                {milestone.blocked > 0 && <span className="ml-2 text-amber-800">· {milestone.blocked} blocked</span>}
                            </p>
                            {milestone.completedAt && !milestone.ready && <p className="text-sm text-amber-800">Linked work needs attention again.</p>}
                            {milestone.missingLists > 0 && <p className="text-sm text-amber-800">A linked task list is unavailable.</p>}
                            <div className="flex flex-wrap gap-2">
                                {milestone.taskListIds.filter((id) => byList.has(id)).map((id) => (
                                    <button key={id} type="button" onClick={() => onOpenList(id)}
                                        className="rounded bg-blue-50 px-2 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100">
                                        {byList.get(id)}
                                    </button>
                                ))}
                            </div>
                            {milestone.remaining.length > 0 && (
                                <details className="text-sm text-gray-700">
                                    <summary className="cursor-pointer">Remaining work ({milestone.remaining.length})</summary>
                                    <ul className="mt-2 space-y-2">
                                        {milestone.remaining.flatMap((id) => {
                                            const task = byTask.get(id);
                                            return task ? [<li key={id}>
                                                <TaskLink task={task} onOpenTask={onOpenTask} /> · {statusLabel(task.status)}
                                                {task.dependencies.some((dependency) => dependency.status !== 'DONE') && ' · Blocked'}
                                            </li>] : [];
                                        })}
                                    </ul>
                                </details>
                            )}
                            {canManage && !draft && (
                                <div className="flex gap-2">
                                    {milestone.completedAt ? (
                                        <Button type="button" variant="secondary" size="sm" disabled={mutation.isPending}
                                            onClick={() => mutation.mutate({ action: 'reopen', id: milestone._id })}>Reopen milestone</Button>
                                    ) : (
                                        <>
                                            <Button type="button" variant="secondary" size="sm" disabled={mutation.isPending}
                                                onClick={() => setDraft({ id: milestone._id, name: milestone.name,
                                                    targetDate: milestone.targetDate.slice(0, 10), taskListIds: milestone.taskListIds })}>Edit milestone</Button>
                                            {milestone.ready && <Button type="button" size="sm" disabled={mutation.isPending}
                                                onClick={() => mutation.mutate({ action: 'close', id: milestone._id })}>Close milestone</Button>}
                                        </>
                                    )}
                                </div>
                            )}
                        </article>
                    );
                })}
            </section>
            <ProjectTimeline plan={plan} onOpenTask={onOpenTask} />
        </div>
    );
}
