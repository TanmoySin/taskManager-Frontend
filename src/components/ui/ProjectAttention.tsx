export const attentionViews = [
    ['overdue', 'Overdue'],
    ['dueThisWeek', 'Due this week'],
    ['blocked', 'Blocked'],
    ['review', 'Waiting for review'],
] as const;

export type AttentionView = typeof attentionViews[number][0];

export default function ProjectAttention({ counts, selected, onSelect, unavailable }: {
    counts?: Record<AttentionView, number>;
    selected?: AttentionView;
    onSelect: (view: AttentionView) => void;
    unavailable: boolean;
}) {
    return (
        <section aria-labelledby="project-attention" className="rounded-xl border border-gray-200 bg-white p-4">
            <h2 id="project-attention" className="mb-3 text-sm font-semibold text-gray-900">Needs attention</h2>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                {attentionViews.map(([view, label]) => (
                    <button type="button" key={view} aria-pressed={selected === view}
                        disabled={!counts} onClick={() => onSelect(view)}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm
                            focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600
                            ${selected === view ? 'border-blue-300 bg-blue-50 text-blue-800' : 'border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
                        <span>{label}</span>
                        <span className="font-semibold tabular-nums">{counts?.[view] ?? '–'}</span>
                    </button>
                ))}
            </div>
            {unavailable && <p role="status" className="mt-2 text-sm text-gray-600">Attention counts are unavailable.</p>}
        </section>
    );
}
