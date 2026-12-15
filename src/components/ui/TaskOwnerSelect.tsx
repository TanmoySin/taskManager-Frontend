type Member = { _id: string; name: string };

export type TaskAssignmentPermissions = {
    canAssignOthers: boolean;
    canAssignSelf: boolean;
};

interface TaskOwnerSelectProps {
    value: string;
    onChange: (ownerId: string) => void;
    selfId?: string;
    members?: Member[];
    currentOwner?: Member;
    disabled?: boolean;
    required?: boolean;
}

export default function TaskOwnerSelect({
    value, onChange, selfId, members = [], currentOwner, disabled, required,
}: TaskOwnerSelectProps) {
    const showCurrentOwner = currentOwner && currentOwner._id !== selfId &&
        !members.some((member) => member._id === currentOwner._id);

    return (
        <label className="block text-sm font-medium text-gray-700">
            Task owner
            <select
                value={value}
                onChange={(event) => onChange(event.target.value)}
                disabled={disabled}
                required={required}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-blue-500 disabled:bg-gray-100"
            >
                <option value="">{required ? 'Choose an owner' : 'Unassigned'}</option>
                {selfId && <option value={selfId}>Assign to me</option>}
                {showCurrentOwner && <option value={currentOwner._id}>{currentOwner.name}</option>}
                {members.filter((member) => member._id !== selfId).map((member) => (
                    <option key={member._id} value={member._id}>{member.name}</option>
                ))}
            </select>
        </label>
    );
}
