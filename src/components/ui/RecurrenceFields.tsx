import Input from './Input';

type Frequency = 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type RecurrenceDraft = {
    frequency: Frequency | '';
    interval: string;
    startsOn: string;
    endsOn: string;
    dueAfterDays: string;
};

export const emptyRecurrence: RecurrenceDraft = { frequency: '', interval: '1', startsOn: '', endsOn: '', dueAfterDays: '0' };
export const frequencyLabels = { DAILY: 'Daily', WEEKLY: 'Weekly', MONTHLY: 'Monthly' };

export function recurrenceDraft(schedule?: {
    frequency?: Frequency;
    interval?: number;
    anchorDate?: string;
    nextRun?: string;
    endDate?: string;
    dueAfterDays?: number;
}, fallbackDate?: string): RecurrenceDraft {
    if (!schedule?.frequency) return emptyRecurrence;
    return {
        frequency: schedule.frequency,
        interval: String(schedule.interval ?? 1),
        startsOn: (schedule.anchorDate ?? schedule.nextRun ?? fallbackDate)?.slice(0, 10) || '',
        endsOn: schedule.endDate?.slice(0, 10) || '',
        dueAfterDays: String(schedule.dueAfterDays ?? 0),
    };
}

export function recurrencePayload(draft: RecurrenceDraft) {
    if (!draft.frequency) return null;
    return { ...draft, interval: Number(draft.interval), dueAfterDays: Number(draft.dueAfterDays), endsOn: draft.endsOn || undefined };
}

export function isValidRecurrence(draft: RecurrenceDraft) {
    if (!draft.frequency) return true;
    const interval = Number(draft.interval);
    const due = Number(draft.dueAfterDays);
    return Boolean(draft.startsOn && (!draft.endsOn || draft.endsOn >= draft.startsOn) &&
        Number.isInteger(interval) && interval >= 1 && interval <= 365 &&
        draft.dueAfterDays !== '' && Number.isInteger(due) && due >= 0 && due <= 365);
}

export default function RecurrenceFields({ value, onChange, suggestedStart, singleColumn = false }: {
    value: RecurrenceDraft;
    onChange: (value: RecurrenceDraft) => void;
    suggestedStart?: string;
    singleColumn?: boolean;
}) {
    const labelClass = 'block space-y-1 text-sm font-medium text-gray-700';
    return (
        <fieldset className="space-y-2 rounded-lg border border-gray-200 p-3">
            <legend className="px-1 text-sm font-semibold text-gray-800">Repeat task</legend>
            <label className={labelClass}>
                <span>Frequency</span>
                <select value={value.frequency} onChange={(event) => onChange({
                    ...value, frequency: event.target.value as RecurrenceDraft['frequency'],
                    startsOn: value.startsOn || suggestedStart || '',
                })} className="block w-full rounded-lg border border-gray-300 px-3 py-2">
                    <option value="">Does not repeat</option>
                    {Object.entries(frequencyLabels).map(([frequency, label]) => <option key={frequency} value={frequency}>{label}</option>)}
                </select>
            </label>
            {value.frequency && <>
                <p className="text-xs text-gray-500">Each date creates a separate task. The schedule continues while earlier tasks are in review.</p>
                <div className={singleColumn ? 'grid gap-2' : 'grid gap-2 sm:grid-cols-2'}>
                    <label className={labelClass}><span>Repeat every ({value.frequency === 'DAILY' ? 'days' : value.frequency === 'WEEKLY' ? 'weeks' : 'months'})</span>
                        <Input type="number" min={1} max={365} required value={value.interval}
                            onChange={(event) => onChange({ ...value, interval: event.target.value })} />
                    </label>
                    <label className={labelClass}><span>Days until due</span>
                        <Input type="number" min={0} max={365} required value={value.dueAfterDays}
                            onChange={(event) => onChange({ ...value, dueAfterDays: event.target.value })} />
                    </label>
                    <label className={labelClass}><span>First repeated task</span>
                        <Input type="date" required value={value.startsOn} onChange={(event) => onChange({ ...value, startsOn: event.target.value })} />
                    </label>
                    <label className={labelClass}><span>End date (optional)</span>
                        <Input type="date" min={value.startsOn} value={value.endsOn} onChange={(event) => onChange({ ...value, endsOn: event.target.value })} />
                    </label>
                </div>
            </>}
        </fieldset>
    );
}
