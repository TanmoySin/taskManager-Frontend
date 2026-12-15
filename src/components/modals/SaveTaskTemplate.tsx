import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import { showToast } from '../../lib/toast';
import { taskTemplatesKey, taskTemplatesPath } from '../../hooks/useTaskTemplates';
import Button from '../ui/Button';
import Input from '../ui/Input';

export default function SaveTaskTemplate({ projectId, taskId, title }: {
    projectId: string;
    taskId: string;
    title: string;
}) {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState('');
    const client = useQueryClient();
    const save = useMutation({
        mutationFn: () => api.post(taskTemplatesPath(projectId), { sourceTaskId: taskId, name: name.trim() }),
        onSuccess: () => {
            void client.invalidateQueries({ queryKey: taskTemplatesKey(projectId) });
            setOpen(false);
            showToast.success('Task template saved');
        },
    });

    if (!open) {
        return <Button type="button" variant="secondary" className="w-full" onClick={() => {
            setName(title.slice(0, 120));
            save.reset();
            setOpen(true);
        }}>Save as task template</Button>;
    }

    return (
        <form className="space-y-2 rounded-lg border border-gray-200 p-2" onSubmit={(event) => {
            event.preventDefault();
            if (name.trim() && !save.isPending) save.mutate();
        }}>
            <Input aria-label="Template name" placeholder="Template name" maxLength={120} required value={name}
                disabled={save.isPending} onChange={(event) => setName(event.target.value)} />
            {save.isError && <p role="alert" className="text-xs text-red-700">
                {(save.error as { response?: { data?: { error?: string } } }).response?.data?.error || 'Could not save template.'}
            </p>}
            <div className="flex flex-wrap gap-2">
                <Button type="submit" size="sm" disabled={!name.trim()} isLoading={save.isPending}>Save template</Button>
                <Button type="button" size="sm" variant="secondary" disabled={save.isPending}
                    onClick={() => setOpen(false)}>Cancel</Button>
            </div>
        </form>
    );
}
