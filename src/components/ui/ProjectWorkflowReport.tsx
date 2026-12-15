import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import api from '../../lib/api';
import Button from './Button';
import Card from './Card';
import TaskPagination, { type TaskPageInfo } from './TaskPagination';

const labels = {
    approved: 'Tasks approved',
    late: 'Approved after due date',
    decisions: 'Review decisions',
    changes: 'Changes requested',
    turnaround: 'Median review turnaround',
};
type Metric = keyof typeof labels;
type Dates = { from: string; to: string };
type Decision = {
    id: string;
    taskId: string;
    title: string;
    taskExists: boolean;
    outcome: 'approved' | 'changes';
    decidedAt: string;
    submittedAt: string | null;
    elapsedMs: number | null;
    dueDate: string | null;
    delivery: 'late' | 'onTime' | 'noDueDate' | 'unknown' | null;
};
type Report = {
    range: Dates & { timeZone: string };
    summary: { approved: number; late: number; decisions: number; changes: number; noDueDate: number; unknownDueDate: number;
        timedDecisions: number; medianMs: number | null };
    rows: Decision[];
    pagination: TaskPageInfo;
};

function duration(ms: number) {
    if (ms < 60000) return '<1 min';
    const minutes = Math.floor(ms / 60000);
    const hours = Math.floor(minutes / 60);
    if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    return `${minutes} min`;
}

function formatInstant(value: string, timeZone: string) {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium', timeStyle: 'short', timeZone,
    }).format(new Date(value));
}

const inputClass = 'rounded-md border border-gray-300 bg-white px-3 py-2 text-sm';

export default function ProjectWorkflowReport({ projectId, userId, onOpenTask }: {
    projectId: string; userId: string; onOpenTask: (id: string) => void;
}) {
    const [range, setRange] = useState<Dates>();
    const [draft, setDraft] = useState<Partial<Dates>>({});
    const [metric, setMetric] = useState<Metric>();
    const [page, setPage] = useState(1);
    const result = useQuery({
        queryKey: ['taskWorkflowReport', projectId, userId, range, metric, page],
        queryFn: async () => (await api.get<Report>(`/projects/${projectId}/task-workflow-report`, {
            params: { ...range, metric, page },
        })).data,
        placeholderData: keepPreviousData,
        staleTime: 0,
    });
    const from = draft.from ?? range?.from ?? result.data?.range.from ?? '';
    const to = draft.to ?? range?.to ?? result.data?.range.to ?? '';
    const report = result.data;
    const summary = report?.summary;
    const changesRate = summary?.decisions ? new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 })
        .format(summary.changes / summary.decisions) : undefined;
    const choose = (key: Metric) => { setMetric(key); setPage(1); };
    const deliveryRows = metric === 'approved' || metric === 'late';

    function count(key: Metric, value: number | string, available: boolean, detail?: string) {
        return (
            <button type="button" aria-pressed={metric === key} disabled={!available} onClick={() => choose(key)}
                className={`rounded-lg border p-3 text-left transition-colors focus-visible:outline focus-visible:outline-blue-600 ${metric === key
                    ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-blue-300 disabled:hover:border-gray-200'}`}>
                <span className="block text-sm text-gray-600">{labels[key]}</span>
                <span className="block text-2xl font-semibold tabular-nums text-gray-900">{value}</span>
                {detail && <span className="block text-xs text-gray-600">{detail}</span>}
            </button>
        );
    }

    return (
        <section className="space-y-4" aria-label="Task workflow report">
            <Card padding="md">
                <h2 className="text-lg font-semibold">Task Workflow Report</h2>
                <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={(event) => {
                    event.preventDefault();
                    if (!from || !to || from > to) return;
                    setRange({ from, to });
                    setDraft({});
                    setPage(1);
                }}>
                    <label className="grid gap-1 text-sm font-medium">From
                        <input type="date" required value={from} max={to || undefined} className={inputClass}
                            onChange={(event) => setDraft((current) => ({ ...current, from: event.target.value }))} />
                    </label>
                    <label className="grid gap-1 text-sm font-medium">To
                        <input type="date" required value={to} min={from || undefined} className={inputClass}
                            onChange={(event) => setDraft((current) => ({ ...current, to: event.target.value }))} />
                    </label>
                    <Button type="submit" size="sm" disabled={!from || !to || from > to}>Apply dates</Button>
                    <Button type="button" size="sm" variant="secondary" onClick={() => {
                        setDraft({});
                        setRange(undefined);
                        setPage(1);
                    }}>Last 30 days</Button>
                </form>
                {report && <p className="mt-2 text-xs text-gray-500">
                    {report.range.from} through {report.range.to} · {report.range.timeZone}
                </p>}
            </Card>

            {result.isFetching && <p role="status" className="text-sm text-gray-600">{report ? 'Updating report…' : 'Loading report…'}</p>}
            {result.isError && <p role="alert" className="text-sm text-red-700">
                {(result.error as { response?: { data?: { error?: string } } }).response?.data?.error || 'Could not load the workflow report.'}
            </p>}

            {summary && <div className="grid gap-4 lg:grid-cols-2">
                <Card padding="md">
                    <h3 className="mb-2 font-semibold">Delivery</h3>
                    <div className="grid gap-2 sm:grid-cols-2">
                        {count('approved', summary.approved, summary.approved > 0)}
                        {count('late', summary.late, summary.late > 0)}
                    </div>
                    <p className="mt-3 text-xs text-gray-600">Each task counts once, using its latest approval in this date range.</p>
                    {(summary.noDueDate > 0 || summary.unknownDueDate > 0) && <p className="mt-1 text-xs text-gray-600">
                        {summary.noDueDate > 0 && `${summary.noDueDate} without a due date.`}
                        {summary.noDueDate > 0 && summary.unknownDueDate > 0 && ' '}
                        {summary.unknownDueDate > 0 && `${summary.unknownDueDate} with an unknown historical due date.`}
                    </p>}
                </Card>
                <Card padding="md">
                    <h3 className="mb-2 font-semibold">Review</h3>
                    <div className="grid gap-2 sm:grid-cols-3">
                        {count('decisions', summary.decisions, summary.decisions > 0)}
                        {count('changes', summary.changes, summary.changes > 0, changesRate ? `${changesRate} of decisions` : undefined)}
                        {count('turnaround', summary.medianMs === null ? '—' : duration(summary.medianMs), summary.timedDecisions > 0,
                            summary.timedDecisions ? `${summary.timedDecisions} timed ${summary.timedDecisions === 1 ? 'decision' : 'decisions'}` : undefined)}
                    </div>
                    <p className="mt-3 text-xs text-gray-600">Turnaround measures each cycle from submission to the review decision.</p>
                </Card>
            </div>}

            {report && metric && !result.isPlaceholderData && <Card padding="md">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">{metric === 'turnaround' ? 'Timed review decisions' : labels[metric]}</h3>
                    <Button type="button" size="sm" variant="secondary" onClick={() => { setMetric(undefined); setPage(1); }}>Close details</Button>
                </div>
                {report.rows.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
                    <thead className="border-b border-gray-200 text-gray-600">
                        <tr>
                            <th scope="col" className="p-2">Task</th>
                            <th scope="col" className="p-2">{deliveryRows ? 'Approved at' : 'Decision'}</th>
                            <th scope="col" className="p-2">{deliveryRows ? 'Due date at approval' : 'Submitted at'}</th>
                            <th scope="col" className="p-2">{deliveryRows ? 'Delivery' : 'Turnaround'}</th>
                        </tr>
                    </thead>
                    <tbody>{report.rows.map((row) => <tr key={row.id} className="border-b border-gray-100">
                        <td className="p-2">
                            {row.taskExists ? <button type="button" className="text-left font-medium text-blue-700 underline"
                                onClick={() => onOpenTask(row.taskId)}>{row.title}</button> : <span>{row.title} · Deleted</span>}
                        </td>
                        <td className="p-2">
                            {!deliveryRows && <span className="block">{row.outcome === 'approved' ? 'Approved' : 'Changes requested'}</span>}
                            <time dateTime={row.decidedAt}>{formatInstant(row.decidedAt, report.range.timeZone)}</time>
                        </td>
                        <td className="p-2">
                            {deliveryRows ? row.dueDate || '—' : row.submittedAt
                                ? <time dateTime={row.submittedAt}>{formatInstant(row.submittedAt, report.range.timeZone)}</time> : '—'}
                        </td>
                        <td className="p-2">
                            {deliveryRows ? (row.delivery === 'late' ? 'Late' : row.delivery === 'onTime' ? 'On time'
                                : row.delivery === 'noDueDate' ? 'No due date' : 'Unknown due date')
                                : row.elapsedMs === null ? '—' : duration(row.elapsedMs)}
                        </td>
                    </tr>)}</tbody>
                </table></div> : <p className="text-sm text-gray-600">No matching decisions in this date range.</p>}
                <TaskPagination page={report.pagination} onPage={setPage} />
            </Card>}
        </section>
    );
}
