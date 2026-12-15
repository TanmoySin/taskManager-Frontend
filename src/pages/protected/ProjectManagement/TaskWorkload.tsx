import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../../lib/api';
import { useAppSelector } from '../../../store/hooks';
import Card from '../../../components/ui/Card';
import TaskPagination from '../../../components/ui/TaskPagination';

const metrics = [
    ['open', 'Open tasks'],
    ['blocked', 'Blocked'],
    ['overdue', 'Overdue'],
    ['reviews', 'Waiting for review'],
] as const;
type Metric = typeof metrics[number][0];
type Row = { id: string; name: string } & Record<Metric, number>;
type Project = { id: string; name: string };
type Drill = { owner: string; name: string; metric: Metric };
type WorkloadTask = { _id: string; title: string; status: string; dueDate?: string; projectId?: { name: string } };

export default function TaskWorkload() {
    const user = useAppSelector((state) => state.auth.user);
    const [projectId, setProjectId] = useState('');
    const [drill, setDrill] = useState<Drill>();
    const [page, setPage] = useState(1);
    const path = '/projects/task-workload';
    const result = useQuery({
        queryKey: ['taskWorkload', user?.id, projectId],
        queryFn: async () => (await api.get<{ rows: Row[]; projects: Project[] }>(path, { params: { projectId: projectId || undefined } })).data,
    });
    const detail = useQuery({
        queryKey: ['taskWorkload', user?.id, projectId, drill?.owner, drill?.metric, page],
        queryFn: async () => (await api.get<{ tasks: WorkloadTask[]; pagination: { currentPage: number; totalPages: number; totalCount: number; limit: number } }>(
            path, { params: { projectId: projectId || undefined, owner: drill?.owner, metric: drill?.metric, page } },
        )).data,
        enabled: Boolean(drill),
    });
    return (
        <main className="space-y-4 p-5 md:p-8">
            <div>
                <h1 className="text-2xl font-semibold">Task workload</h1>
                <p className="mt-1 text-sm text-gray-600">Open assignments and review queues across the projects you lead.</p>
            </div>
            <Card padding="md">
                <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    Project
                    <select value={projectId} className="rounded-md border border-gray-300 px-3 py-2"
                        onChange={(event) => { setProjectId(event.target.value); setDrill(undefined); setPage(1); }}>
                        <option value="">All projects I lead</option>
                        {result.data?.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                    </select>
                </label>
                {result.isPending && <p className="mt-3 text-sm">Loading workload…</p>}
                {result.isError && <p role="alert" className="mt-3 text-sm text-red-700">Could not load workload.</p>}
                {result.data && (result.data.rows.length ? <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-gray-200 text-gray-600"><tr>
                            <th className="p-2">Team member</th>
                            {metrics.map(([key, label]) => <th key={key} className="p-2">{label}</th>)}
                        </tr></thead>
                        <tbody>{result.data.rows.map((row) => <tr key={row.id} className="border-b border-gray-100">
                            <th scope="row" className="p-2 font-medium">{row.name}</th>
                            {metrics.map(([metric, label]) => <td key={metric} className="p-2">
                                {row[metric] ? <button type="button" className="font-medium text-blue-700 underline"
                                    aria-label={`${row.name}: ${row[metric]} ${label.toLowerCase()}`}
                                    onClick={() => { setDrill({ owner: row.id, name: row.name, metric }); setPage(1); }}>
                                    {row[metric]}
                                </button> : 0}
                            </td>)}
                        </tr>)}</tbody>
                    </table>
                </div> : <p className="mt-3 text-sm text-gray-600">{result.data.projects.length ? 'No open work in this selection.' : 'No projects you can manage.'}</p>)}
            </Card>
            {drill && <Card padding="md">
                <h2 className="font-semibold">{drill.name} · {metrics.find(([key]) => key === drill.metric)?.[1]}</h2>
                {detail.isPending && <p className="mt-2 text-sm">Loading tasks…</p>}
                {detail.isError && <p role="alert" className="mt-2 text-sm text-red-700">Could not load tasks.</p>}
                {detail.data && <>
                    <ul className="mt-2 divide-y divide-gray-100">
                        {detail.data.tasks.map((task) => <li key={task._id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                            <Link to={`/tasks/${task._id}`} className="font-medium text-blue-700 hover:underline">{task.title}</Link>
                            <span className="text-gray-600">{task.projectId?.name} · {task.status.replaceAll('_', ' ')}{task.dueDate && ` · Due ${task.dueDate.slice(0, 10)}`}</span>
                        </li>)}
                    </ul>
                    {!detail.data.tasks.length && <p className="mt-2 text-sm text-gray-600">There are no tasks in this count now.</p>}
                    <TaskPagination page={detail.data.pagination} onPage={setPage} />
                </>}
            </Card>}
        </main>
    );
}
