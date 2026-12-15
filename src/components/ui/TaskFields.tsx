import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import Button from './Button';

export type Field = { _id: string; name: string; kind: 'text' | 'number' | 'date' | 'dropdown'; options: string[] };
export type FieldValues = Record<string, string | number | null>;
export type CustomFilter = { customField?: string; customValue?: string };
const control = 'rounded-md border border-gray-300 bg-white px-3 py-2 text-sm';
const endpoint = (projectId?: string) => `/projects/${projectId}/task-fields`;

export function useTaskFields(projectId?: string, userId?: string, enabled = true) {
    return useQuery({
        queryKey: ['taskFields', projectId, userId],
        queryFn: async () => (await api.get<Field[]>(endpoint(projectId))).data,
        enabled: Boolean(projectId && userId && enabled),
    });
}

function ValueInput({ field, value, onChange, label }: {
    field: Field; value: string | number | null | undefined; onChange: (value: string) => void; label?: string;
}) {
    if (field.kind === 'dropdown') {
        return <select aria-label={label || field.name} value={value ?? ''} className={control}
            onChange={(event) => onChange(event.target.value)}>
            <option value="">Select an option</option>
            {field.options.map((option) => <option key={option}>{option}</option>)}
        </select>;
    }
    return <input aria-label={label || field.name} type={field.kind} value={value ?? ''} className={control}
        step={field.kind === 'number' ? 'any' : undefined} maxLength={1000}
        onChange={(event) => onChange(event.target.value)} />;
}

export function TaskFieldValues({ fields, values, onChange }: {
    fields: Field[]; values: FieldValues; onChange?: (values: FieldValues) => void;
}) {
    const visible = onChange ? fields : fields.filter((field) => values[field._id] !== null && values[field._id] !== undefined);
    if (!visible.length) return null;
    return (
        <fieldset className="space-y-2 rounded-lg border border-gray-200 p-3">
            <legend className="px-1 text-sm font-semibold text-gray-800">Custom fields</legend>
            {visible.map((field) => <label key={field._id} className="grid gap-1 text-sm text-gray-700">
                <span className="font-medium">{field.name}</span>
                {onChange ? <ValueInput field={field} value={values[field._id]}
                    onChange={(value) => onChange({ ...values, [field._id]: value || null })} /> : <span>{values[field._id]}</span>}
            </label>)}
        </fieldset>
    );
}

export function TaskFieldFilter({ fields, active, onApply }: {
    fields: Field[]; active: CustomFilter; onApply: (value: CustomFilter) => void;
}) {
    const [draftField, setDraftField] = useState(active.customField || '');
    const [draftValue, setDraftValue] = useState(active.customValue || '');
    const field = fields.find((item) => item._id === draftField);
    if (!fields.length) return null;
    return (
        <form className="flex flex-wrap items-center gap-2 border-t border-gray-200 pt-3" onSubmit={(event) => {
            event.preventDefault();
            if (field && draftValue.trim()) onApply({ customField: field._id, customValue: draftValue.trim() });
        }}>
            <select aria-label="Filter by custom field" className={control} value={draftField}
                onChange={(event) => { setDraftField(event.target.value); setDraftValue(''); }}>
                <option value="">Custom field filter</option>
                {fields.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </select>
            {field && <>
                <span className="text-sm text-gray-600">equals</span>
                <ValueInput field={field} value={draftValue} onChange={setDraftValue} label="Custom field filter value" />
                <Button type="submit" size="sm" variant="secondary" disabled={!draftValue.trim()}>Apply field filter</Button>
            </>}
            {active.customField && <Button type="button" size="sm" variant="secondary" onClick={() => onApply({})}>
                Clear field filter
            </Button>}
        </form>
    );
}

export function TaskFieldSettings({ projectId, fields }: { projectId: string; fields: Field[] }) {
    const [name, setName] = useState('');
    const [kind, setKind] = useState<Field['kind']>('text');
    const [options, setOptions] = useState('');
    const client = useQueryClient();
    const save = useMutation({
        mutationFn: () => api.post(endpoint(projectId), { name, kind, options: options.split(/\r?\n/).map((value) => value.trim()).filter(Boolean) }),
        onSuccess: () => {
            setName('');
            setOptions('');
            void client.invalidateQueries({ queryKey: ['taskFields', projectId] });
        },
    });
    return (
        <details className="rounded-lg border border-gray-200 bg-white p-4">
            <summary className="cursor-pointer font-semibold">Custom task fields</summary>
            {fields.length > 0 && <ul className="my-2 space-y-1 text-sm text-gray-700">
                {fields.map((field) => <li key={field._id}>{field.name} · {field.kind}
                    {field.options.length > 0 && ` · ${field.options.join(', ')}`}</li>)}
            </ul>}
            <form className="mt-3 flex flex-wrap items-start gap-2" onSubmit={(event) => {
                event.preventDefault();
                if (name.trim() && !save.isPending) save.mutate();
            }}>
                <input aria-label="Custom field name" placeholder="Field name" maxLength={80}
                    value={name} onChange={(event) => setName(event.target.value)} className={control} required />
                <select aria-label="Custom field type" value={kind} onChange={(event) => setKind(event.target.value as Field['kind'])} className={control}>
                    <option value="text">Text</option><option value="number">Number</option>
                    <option value="date">Date</option><option value="dropdown">Dropdown</option>
                </select>
                {kind === 'dropdown' && <textarea aria-label="Dropdown options" placeholder="One option per line" rows={3}
                    value={options} onChange={(event) => setOptions(event.target.value)} className={control} required />}
                <Button type="submit" size="sm" isLoading={save.isPending} disabled={!name.trim()}>Add field</Button>
            </form>
            {save.isError && <p role="alert" className="mt-2 text-sm text-red-700">
                {(save.error as { response?: { data?: { error?: string } } }).response?.data?.error || 'Could not add field.'}
            </p>}
        </details>
    );
}
