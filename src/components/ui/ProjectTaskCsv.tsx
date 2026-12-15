import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import { showToast } from '../../lib/toast';
import Button from './Button';
import Modal from './Modal';

type CsvOutcome = { line: number; title: string; state: 'valid' | 'error' | 'imported' | 'alreadyImported'; message?: string };
const outcomeLabels = { valid: 'Ready', error: 'Error', imported: 'Imported', alreadyImported: 'Already imported' };

function downloadCsv(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ProjectTaskCsv({ projectId, projectKey, filters, canImport }: {
    projectId: string; projectKey: string; filters: Record<string, unknown>; canImport: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [file, setFile] = useState<{ text: string; batchId: string }>();
    const [readError, setReadError] = useState('');
    const [reading, setReading] = useState(false);
    const selectedFile = useRef<File | null>(null);
    const client = useQueryClient();
    const url = `/projects/${projectId}/task-csv`;
    const exportTasks = useMutation({
        mutationFn: async () => {
            const { data } = await api.get<Blob>(url, { params: filters, responseType: 'blob' });
            downloadCsv(data, `${projectKey}-tasks.csv`);
        },
        onError: async (error: any) => {
            const body = error.response?.data;
            const message = body instanceof Blob ? await body.text().then(JSON.parse).catch(() => null) : body;
            showToast.error(message?.error || 'Could not export task list');
        },
    });
    const upload = useMutation({
        mutationFn: async (mode: 'preview' | 'import') => {
            if (!file) throw new Error('Choose a CSV file');
            return (await api.post<{ rows: CsvOutcome[] }>(url, { csv: file.text, batchId: file.batchId, mode })).data.rows;
        },
        onSuccess: (_, mode) => {
            if (mode === 'import') {
                for (const key of ['projectTasks', 'projectStats', 'myTasks', 'myActiveTasks', 'kanbanBoard', 'taskWorkload', 'notifications']) {
                    void client.invalidateQueries({ queryKey: [key] });
                }
            }
        },
    });
    const rows = upload.data ?? [];
    const ready = rows.filter((row) => row.state === 'valid').length;
    const imported = rows.filter((row) => row.state === 'imported' || row.state === 'alreadyImported').length;
    const errors = rows.filter((row) => row.state === 'error').length;

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="secondary" isLoading={exportTasks.isPending}
                onClick={() => exportTasks.mutate()}>Export filtered CSV</Button>
            {canImport && <Button type="button" size="sm" variant="secondary" onClick={() => setOpen(true)}>Import CSV</Button>}
            {open && <Modal isOpen={open} onClose={() => { if (!upload.isPending) setOpen(false); }} title="Import tasks from CSV" size="xl">
                <div className="space-y-3">
                    <p className="text-sm text-gray-600">Choose a file with up to 500 tasks, then preview the rows before importing.</p>
                    <button type="button" className="text-sm text-blue-700 underline" onClick={() => downloadCsv(new Blob([
                        'Title,Description,Priority,Status,Owner Email,Reviewer Email,Task List,Start Date,Due Date,Labels\r\n',
                    ], { type: 'text/csv' }), 'task-import-template.csv')}>Download CSV template</button>
                    <input type="file" accept=".csv,text/csv" aria-label="Task CSV file" className="block max-w-full text-sm"
                        disabled={upload.isPending} onChange={async (event) => {
                            const chosen = event.target.files?.[0] ?? null;
                            selectedFile.current = chosen;
                            upload.reset();
                            setFile(undefined);
                            setReadError('');
                            setReading(false);
                            if (!chosen) return;
                            if (chosen.size > 1024 * 1024) { setReadError('Choose a CSV file up to 1 MB.'); return; }
                            setReading(true);
                            try {
                                const text = await chosen.text();
                                if (selectedFile.current === chosen) setFile({ text, batchId: crypto.randomUUID() });
                            } catch {
                                if (selectedFile.current === chosen) setReadError('Could not read the file.');
                            } finally {
                                if (selectedFile.current === chosen) setReading(false);
                            }
                        }} />
                    {readError && <p role="alert" className="text-sm text-red-700">{readError}</p>}
                    {upload.isError && <p role="alert" className="text-sm text-red-700">
                        {(upload.error as { response?: { data?: { error?: string } } }).response?.data?.error || upload.error.message}
                    </p>}
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" variant="secondary" disabled={!file || reading || upload.isPending}
                            onClick={() => upload.mutate('preview')}>Preview rows</Button>
                        {file && (ready > 0 || (upload.isError && upload.variables === 'import')) &&
                            <Button type="button" size="sm" disabled={upload.isPending}
                                onClick={() => upload.mutate('import')}>{ready ? `Import ${ready} valid tasks` : 'Retry import'}</Button>}
                    </div>
                    {rows.length > 0 && <>
                        <p role="status" className="text-sm text-gray-700">{ready} ready · {imported} imported · {errors} with errors</p>
                        <div className="max-h-64 overflow-auto rounded-md border border-gray-200">
                            <table className="w-full text-left text-sm">
                                <thead className="sticky top-0 bg-gray-100">
                                    <tr><th className="p-2">Line</th><th className="p-2">Task</th><th className="p-2">Result</th></tr>
                                </thead>
                                <tbody>{rows.map((row) => <tr key={row.line} className="border-t border-gray-100">
                                    <td className="p-2">{row.line}</td><td className="max-w-xs break-words p-2">{row.title}</td>
                                    <td className={row.state === 'error' ? 'p-2 text-red-700' : 'p-2'}>
                                        {outcomeLabels[row.state]}{row.message && ` · ${row.message}`}
                                    </td>
                                </tr>)}</tbody>
                            </table>
                        </div>
                    </>}
                </div>
            </Modal>}
        </div>
    );
}
