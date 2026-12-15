import type { TaskList } from '../../hooks/useTaskLists';

export default function TaskListSelect({ lists = [], value, onChange, disabled }: {
    lists?: TaskList[];
    value: string;
    onChange: (id: string) => void;
    disabled?: boolean;
}) {
    return (
        <label className="block text-sm font-medium text-gray-700">
            Task list
            <select value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                <option value="">No task list</option>
                {lists.map((list) => <option key={list._id} value={list._id}>{list.name}</option>)}
            </select>
        </label>
    );
}
