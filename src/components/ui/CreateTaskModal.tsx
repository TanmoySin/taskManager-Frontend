import { TaskFieldValues, useTaskFields, type FieldValues } from './TaskFields';
import RecurrenceFields, { emptyRecurrence, isValidRecurrence, recurrencePayload } from './RecurrenceFields';
import { useTaskLists } from '../../hooks/useTaskLists';
import { useTaskTemplates } from '../../hooks/useTaskTemplates';
import TaskListSelect from './TaskListSelect';
import { taskStatuses, isReviewStatus } from '../../lib/taskViews';
import { type FC, useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import Modal from './Modal';
import Input from './Input';
import Button from './Button';
import TaskOwnerSelect, { type TaskAssignmentPermissions } from './TaskOwnerSelect';
import { useAppSelector } from '../../store/hooks';
import { Plus, Calendar } from 'lucide-react';

interface CreateTaskModalProps {
    isOpen: boolean;
    onClose: () => void;
    defaultProjectId?: string;
}

const CreateTaskModal: FC<CreateTaskModalProps> = ({
    isOpen,
    onClose,
    defaultProjectId,
}) => {
    const queryClient = useQueryClient();
    const currentUserId = useAppSelector((state) => state.auth.user?.id);
    const [repeat, setRepeat] = useState(emptyRecurrence);
    const [fieldValues, setFieldValues] = useState<FieldValues>({});
    const [templateChoice, setTemplateChoice] = useState<{ projectId: string; templateId: string }>();

    const [formData, setFormData] = useState({
        title: '',
        description: '',
        projectId: defaultProjectId || '',
        priority: 'MEDIUM',
        assigneeId: undefined as string | undefined,
        status: 'TODO',
        taskListId: '',
        reviewerId: '',
        startDate: '',
        dueDate: '',
        labels: '' as string,
    });

    useEffect(() => {
        if (defaultProjectId) {
            setFieldValues({});
            setFormData((prev) => ({ ...prev, projectId: defaultProjectId, assigneeId: undefined, taskListId: '', reviewerId: '' }));
        }
    }, [defaultProjectId]);

    const { data: projectsData, isLoading: projectsLoading } = useQuery({
        queryKey: ['projects', 'task-assignment', currentUserId],
        queryFn: async () => {
            const response = await api.get('/projects');
            return response.data;
        },
        enabled: isOpen && Boolean(currentUserId),
    });

    const allProjects = Array.isArray(projectsData)
        ? projectsData
        : projectsData?.projects || [];
    const projects = allProjects.filter((project: { canCreateTask?: boolean }) => project.canCreateTask);

    const assignmentPermissions: TaskAssignmentPermissions | undefined =
        projects.find((project: { _id: string }) => project._id === formData.projectId)?.assignmentPermissions;
    const selfId = assignmentPermissions?.canAssignSelf ? currentUserId : undefined;
    const assigneeId = formData.assigneeId ?? selfId ?? '';

    const { data: projectMembers, isLoading: membersLoading } = useQuery({
        queryKey: ['projectMembers', formData.projectId],
        queryFn: async () => {
            if (!formData.projectId) return [];
            const response = await api.get(`/projects/${formData.projectId}/members`);
            return response.data;
        },
        enabled: !!formData.projectId && isOpen && assignmentPermissions?.canAssignOthers === true,
    });

    const { data: taskLists, isLoading: listsLoading } = useTaskLists(formData.projectId, isOpen);
    const { data: customFields = [] } = useTaskFields(formData.projectId, currentUserId, isOpen);
    const templates = useTaskTemplates(formData.projectId, currentUserId, isOpen && Boolean(assignmentPermissions));
    const templateId = templateChoice?.projectId === formData.projectId ? templateChoice.templateId : '';
    const template = templates.data?.find((item) => item._id === templateId);
    const ownerRequired = Boolean(templateId) || formData.status === 'IN_PROGRESS';

    const applyTemplate = (id: string) => {
        const item = templates.data?.find((candidate) => candidate._id === id);
        if (!item) {
            setTemplateChoice(undefined);
            return;
        }
        setTemplateChoice({ projectId: formData.projectId, templateId: item._id });
        setFormData((current) => ({
            ...current,
            title: item.title,
            description: item.description || '',
            taskListId: taskLists?.find((list) => list._id === item.taskListId)?._id || '',
            priority: item.priority,
            assigneeId: current.assigneeId ?? (assignmentPermissions?.canAssignOthers ? '' : undefined),
        }));
    };

    const createTaskMutation = useMutation({
        mutationFn: (data: any) => api.post('/tasks', data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['projectTasks'] });
            queryClient.invalidateQueries({ queryKey: ['projectStats'] });
            queryClient.invalidateQueries({ queryKey: ['myTasks'] });
            queryClient.invalidateQueries({ queryKey: ['myActiveTasks'] });
            queryClient.invalidateQueries({ queryKey: ['kanbanBoard'] });
            onClose();
            resetForm();
        },
        onError: (error: any) => {
            console.error('Create task error:', error.response?.data || error.message);
            alert(
                'Failed to create task: ' +
                (error.response?.data?.error || error.message),
            );
        },
    });

    const resetForm = () => {
        setRepeat(emptyRecurrence);
        setFieldValues({});
        setTemplateChoice(undefined);
        setFormData({
            title: '',
            description: '',
            projectId: defaultProjectId || '',
            priority: 'MEDIUM',
            assigneeId: undefined,
            status: 'TODO',
            taskListId: '',
            reviewerId: '',
            startDate: '',
            dueDate: '',
            labels: '',
        });
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!isValidRecurrence(repeat) || (ownerRequired && !assigneeId)) return;

        const payload = {
            title: formData.title,
            description: formData.description,
            projectId: formData.projectId,
            taskTemplateId: templateId || undefined,
            customFields: fieldValues,
            priority: formData.priority,
            assigneeId: assignmentPermissions ? assigneeId || null : undefined,
            status: formData.status,
            taskListId: formData.taskListId || null,
            reviewerId: formData.reviewerId || undefined,
            startDate: formData.startDate || undefined,
            dueDate: formData.dueDate || undefined,
            recurrence: recurrencePayload(repeat) ?? undefined,
            labels: formData.labels
                ? formData.labels
                    .split(',')
                    .map((l) => l.trim())
                    .filter(Boolean)
                : [],
        };

        createTaskMutation.mutate(payload);
    };

    const handleProjectChange = (projectId: string) => {
        setFieldValues({});
        setTemplateChoice(undefined);
        setFormData((prev) => ({
            ...prev,
            ...(templateId ? { title: '', description: '', priority: 'MEDIUM' } : {}),
            projectId,
            assigneeId: undefined,
            taskListId: '',
            reviewerId: '',
        }));
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Create New Task" size="lg">
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-center justify-center mb-4">
                    <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                        <Plus className="w-8 h-8 text-blue-600" />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Project <span className="text-red-500">*</span>
                    </label>
                    <select
                        required
                        value={formData.projectId}
                        onChange={(e) => handleProjectChange(e.target.value)}
                        disabled={!!defaultProjectId || projectsLoading}
                        className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                    >
                        <option value="">
                            {projectsLoading ? 'Loading projects...' : 'Select project'}
                        </option>
                        {!projectsLoading && projects && projects.length > 0 ? (
                            projects.map((project: any) => (
                                <option key={project._id} value={project._id}>
                                    {project.name}
                                </option>
                            ))
                        ) : !projectsLoading && projects.length === 0 ? (
                            <option value="" disabled>
                                No projects available. Create a project first.
                            </option>
                        ) : null}
                    </select>
                    {defaultProjectId && (
                        <p className="text-xs text-blue-600 mt-1">
                            ✓ Project pre-selected from current view
                        </p>
                    )}
                    {!defaultProjectId && projects.length === 0 && !projectsLoading && (
                        <p className="text-xs text-red-600 mt-1">
                            ⚠ You need to create a project before creating tasks
                        </p>
                    )}
                </div>

                {formData.projectId && Boolean(templates.data?.length) && (
                    <label className="block text-sm font-medium text-gray-700">
                        Task template
                        <select value={templateId} onChange={(event) => applyTemplate(event.target.value)}
                            disabled={listsLoading} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                            <option value="">No template</option>
                            {templates.data?.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
                        </select>
                    </label>
                )}
                {templates.isError && <p role="status" className="text-sm text-red-700">Could not load task templates.</p>}

                <Input
                    label="Task Title"
                    type="text"
                    placeholder="e.g., Design landing page, Fix login bug"
                    required
                    value={formData.title}
                    onChange={(e) =>
                        setFormData({ ...formData, title: e.target.value })
                    }
                />

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Description
                    </label>
                    <textarea
                        placeholder="What needs to be done?"
                        rows={3}
                        value={formData.description}
                        onChange={(e) =>
                            setFormData({ ...formData, description: e.target.value })
                        }
                        className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    />
                </div>

                {Boolean(template?.requiredSubtasks.length) && (
                    <div className="rounded-lg border border-gray-200 p-3 text-sm">
                        <p className="font-medium text-gray-700">Required subtasks from template</p>
                        <ol className="mt-1 list-decimal space-y-1 pl-5 text-gray-600">
                            {template?.requiredSubtasks.map((title, index) => <li key={index}>{title}</li>)}
                        </ol>
                    </div>
                )}

                <TaskListSelect value={formData.taskListId} lists={taskLists}
                    disabled={!formData.projectId || listsLoading}
                    onChange={(taskListId) => setFormData({ ...formData, taskListId })} />
                <TaskOwnerSelect
                    value={assigneeId}
                    onChange={(ownerId) => setFormData({ ...formData, assigneeId: ownerId, reviewerId: ownerId === formData.reviewerId ? '' : formData.reviewerId })}
                    selfId={selfId}
                    required={ownerRequired}
                    members={assignmentPermissions?.canAssignOthers ? projectMembers?.filter((member: { isActive?: boolean }) => member.isActive !== false) : undefined}
                    disabled={!formData.projectId || membersLoading ||
                        !(assignmentPermissions?.canAssignOthers || selfId)}
                />
                {formData.status === 'IN_PROGRESS' && !assigneeId && (
                    <p role="status" className="text-sm text-amber-800">Choose an owner before starting work.</p>
                )}
                {assignmentPermissions?.canAssignOthers && (
                    <label className="block text-sm font-medium text-gray-700">
                        Reviewer
                        <select value={formData.reviewerId} onChange={(event) => setFormData({ ...formData, reviewerId: event.target.value })}
                            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                            <option value="">Use project default</option>
                            {projectMembers?.filter((member: any) => member._id !== assigneeId &&
                                ['CONTRIBUTOR', 'PROJECT_ADMIN'].includes(member.projectRole)).map((member: any) => (
                                <option key={member._id} value={member._id}>{member.name}</option>
                            ))}
                        </select>
                    </label>
                )}


                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                            Priority
                        </label>
                        <select
                            value={formData.priority}
                            onChange={(e) =>
                                setFormData({ ...formData, priority: e.target.value })
                            }
                            className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="LOW">Low</option>
                            <option value="MEDIUM">Medium</option>
                            <option value="HIGH">High</option>
                            <option value="URGENT">Urgent</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                            Status
                        </label>
                        <select
                            value={formData.status}
                            onChange={(e) =>
                                setFormData({ ...formData, status: e.target.value })
                            }
                            className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        >
                            {taskStatuses.filter(([status]) => !isReviewStatus(status) && status !== 'CANCELED')
                            .map(([status, label]) => <option key={status} value={status}>{label}</option>)}
                        </select>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5 flex items-center">
                            <Calendar className="w-3.5 h-3.5 mr-1.5" />
                            Start Date
                        </label>
                        <Input
                            type="date"
                            value={formData.startDate}
                            onChange={(e) =>
                                setFormData({ ...formData, startDate: e.target.value })
                            }
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5 flex items-center">
                            <Calendar className="w-3.5 h-3.5 mr-1.5" />
                            Due Date
                        </label>
                        <Input
                            type="date"
                            value={formData.dueDate}
                            onChange={(e) =>
                                setFormData({ ...formData, dueDate: e.target.value })
                            }
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Labels
                    </label>
                    <Input
                        type="text"
                        placeholder="e.g., frontend, bug, urgent"
                        value={formData.labels}
                        onChange={(e) =>
                            setFormData({ ...formData, labels: e.target.value })
                        }
                    />
                </div>

                <TaskFieldValues fields={customFields} values={fieldValues} onChange={setFieldValues} />
                <RecurrenceFields value={repeat} onChange={setRepeat} suggestedStart={formData.startDate} />

                {createTaskMutation.isError && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                        Failed to create task. Please try again.
                    </div>
                )}

                <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                    <Button type="button" variant="secondary" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        variant="primary"
                        isLoading={createTaskMutation.isPending}
                        disabled={!formData.projectId || projectsLoading || !isValidRecurrence(repeat) || Boolean(ownerRequired && !assigneeId)}
                    >
                        Create Task
                    </Button>
                </div>
            </form>
        </Modal>
    );
};

export default CreateTaskModal;
