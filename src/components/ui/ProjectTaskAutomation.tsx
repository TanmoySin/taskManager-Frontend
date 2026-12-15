import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import { showToast } from '../../lib/toast';
import Button from './Button';

const rules = [
    ['blockedHours', 'Blocked status'],
    ['reviewHours', 'Waiting in review'],
] as const;
type Rule = typeof rules[number][0];
type Automation = Partial<Record<Rule, number | null>>;

function RuleEditor({ rule, label, value, save, busy }: {
    rule: Rule; label: string; value?: number | null; save: (rule: Rule, hours: number | null) => void; busy: boolean;
}) {
    const [enabled, setEnabled] = useState(Boolean(value));
    const [hours, setHours] = useState(String(value ?? 48));
    return (
        <form className="flex flex-wrap items-center gap-3 border-t border-gray-100 py-3 text-sm" onSubmit={(event) => {
            event.preventDefault();
            if (!busy) save(rule, enabled ? Number(hours) : null);
        }}>
            <label className="flex min-w-40 items-center gap-2">
                <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />{label}
            </label>
            {enabled && <label className="flex items-center gap-2">
                After <input type="number" aria-label={`${label} hours`} min={1} max={720} required
                    value={hours} onChange={(event) => setHours(event.target.value)}
                    className="w-20 rounded-md border border-gray-300 px-2 py-1" /> hours
            </label>}
            <Button type="submit" size="sm" variant="secondary" disabled={busy || (enabled ? Number(hours) === value : !value)}>Save rule</Button>
        </form>
    );
}

export default function ProjectTaskAutomation({ projectId }: { projectId: string }) {
    const client = useQueryClient();
    const queryKey = ['taskAutomation', projectId];
    const url = `/projects/${projectId}/task-automation`;
    const config = useQuery({ queryKey, queryFn: async () => (await api.get<Automation>(url)).data });
    const update = useMutation({
        mutationFn: async ({ rule, hours }: { rule: Rule; hours: number | null }) =>
            (await api.patch<Automation>(url, { rule, afterHours: hours })).data,
        onSuccess: (result) => { client.setQueryData(queryKey, result); showToast.success('Automation saved'); },
        onError: (error: any) => showToast.error(error.response?.data?.error || 'Could not save automation'),
    });

    return (
        <details className="rounded-lg border border-gray-200 bg-white p-4">
            <summary className="cursor-pointer font-semibold">Task automation</summary>
            <p className="my-3 text-sm text-gray-600">Each enabled rule sends the project owner one in-app alert per time a task enters that status.</p>
            {config.isPending && <p className="text-sm text-gray-500">Loading rules…</p>}
            {config.isError && <p role="alert" className="text-sm text-red-700">Could not load automation.</p>}
            {config.data && rules.map(([rule, label]) => <RuleEditor key={`${rule}:${config.data[rule] ?? 'off'}`}
                rule={rule} label={label} value={config.data[rule]} busy={update.isPending}
                save={(selected, hours) => update.mutate({ rule: selected, hours })} />)}
        </details>
    );
}
