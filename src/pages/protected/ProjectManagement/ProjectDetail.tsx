import ProjectWorkflowReport from '../../../components/ui/ProjectWorkflowReport';
import ProjectTaskAutomation from '../../../components/ui/ProjectTaskAutomation';
import ProjectTaskCsv from '../../../components/ui/ProjectTaskCsv';
import { TaskFieldFilter, TaskFieldSettings, useTaskFields, type CustomFilter } from '../../../components/ui/TaskFields';
import { ProjectBulkActions, SavedTaskViews, type SavedViewFilters } from '../../../components/ui/ProjectTaskControls';
import { dueDateOptions, dueDateParams, isReviewStatus, taskStatuses } from '../../../lib/taskViews';
import { useTaskLists } from '../../../hooks/useTaskLists';
import TaskPagination from '../../../components/ui/TaskPagination';
import ProjectAttention, { attentionViews, type AttentionView } from '../../../components/ui/ProjectAttention';
import ProjectPlan from '../../../components/ui/ProjectPlan';
import ProjectTaskSettings from '../../../components/ui/ProjectTaskSettings';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../lib/api';
import { showToast } from '../../../lib/toast';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import DropdownMenu from '../../../components/ui/DropdownMenu';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import EditProjectModal from '../../../components/modals/EditProjectModal';
import TaskDetailModal from '../../../components/modals/TaskDetailModal';
import CreateTaskModal from '../../../components/ui/CreateTaskModal';
import ProjectMembersModal from '../../../components/modals/ProjectMembersModal';
import {
    ArrowLeft,
    Plus,
    Search,
    Filter,
    Users,
    MoreVertical,
    Edit,
    Trash2,
    Archive,
    Settings,
    Copy,
    TrendingUp,
    AlertCircle,
    CheckCircle2,
    Clock,
    Target,
    X,
    BarChart3,
    UserPlus,
    RefreshCw,
    Calendar,
} from 'lucide-react';
import { useAppSelector } from '../../../store/hooks';
import DeadlineBadge from '../TaskManager/DeadlineBadge';

function getReviewWait(submittedAt: string | undefined, now: number) {
    if (!submittedAt) return 'Submission time unavailable';
    const minutes = Math.max(0, Math.floor((now - new Date(submittedAt).getTime()) / 60000));
    if (minutes < 1) return 'Submitted just now';
    const format = new Intl.RelativeTimeFormat(undefined, { numeric: 'always' });
    if (minutes < 60) return `Submitted ${format.format(-minutes, 'minute')}`;
    const hours = Math.floor(minutes / 60);
    return `Submitted ${hours < 24 ? format.format(-hours, 'hour') : format.format(-Math.floor(hours / 24), 'day')}`;
}

export default function ProjectDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const requestedReport = searchParams.get('tab') === 'reports';
    const selectTab = (reports: boolean) => setSearchParams((current) => {
        const next = new URLSearchParams(current);
        if (reports) next.set('tab', 'reports');
        else next.delete('tab');
        return next;
    });
    const queryClient = useQueryClient();
    const user = useAppSelector((state) => state.auth.user);

    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [priorityFilter, setPriorityFilter] = useState('ALL');
    const [ownerFilter, setOwnerFilter] = useState('ALL');
    const [listFilter, setListFilter] = useState('ALL');
    const [dueFilter, setDueFilter] = useState('ALL');
    const [fieldSelection, setFieldSelection] = useState<{ projectId?: string; filter: CustomFilter }>();
    const customFilter = fieldSelection?.projectId === id ? fieldSelection?.filter ?? {} : {};
    const setCustomFilter = (filter: CustomFilter) => setFieldSelection({ projectId: id, filter });
    const { data: customFields = [] } = useTaskFields(id, user?.id);
    const [taskSort, setTaskSort] = useState('position');
    const [groupByList, setGroupByList] = useState(true);
    const [page, setPage] = useState(1);
    const [selection, setSelection] = useState<{ projectId?: string; ids: string[] }>({ ids: [] });
    const selected = selection.projectId === id ? selection.ids : [];
    const setSelected = (ids: string[]) => setSelection({ projectId: id, ids });
    const toggleSelected = (taskId: string) => {
        if (selected.includes(taskId)) setSelected(selected.filter((item) => item !== taskId));
        else if (selected.length < 100) setSelected([...selected, taskId]);
    };
    const applyView = (view: SavedViewFilters) => {
        setSearchQuery(view.search);
        setStatusFilter(view.status);
        setPriorityFilter(view.priority);
        setOwnerFilter(view.owner);
        setListFilter(view.taskList);
        setDueFilter(view.due);
        setAttention(attentionViews.find(([value]) => value === view.attention)?.[0]);
        setTaskSort(view.sort);
        setGroupByList(view.grouped);
        setCustomFilter({ customField: view.customField, customValue: view.customValue });
        setPage(1);
    };
    const [attention, setAttention] = useState<AttentionView>();
    const [now, setNow] = useState(Date.now);
    const taskFiltersRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 60000);
        return () => window.clearInterval(timer);
    }, []);
    const today = new Date(now);
    const attentionDate = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())).toISOString().slice(0, 10);
    const { data: taskLists = [] } = useTaskLists(id);
    const filters = {
        attention,
        attentionDate: attention ? attentionDate : undefined,
        search: searchQuery || undefined,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        priority: priorityFilter === 'ALL' ? undefined : priorityFilter,
        assigneeId: ownerFilter === 'ALL' ? undefined : ownerFilter,
        taskListId: listFilter === 'ALL' ? undefined : listFilter,
        sortBy: taskSort,
        sortOrder: taskSort === 'priority' ? 'desc' : 'asc',
        ...dueDateParams(dueFilter),
        ...customFilter,
    };
    const hasFilters = Boolean(customFilter.customField || attention || searchQuery || [statusFilter, priorityFilter, ownerFilter, listFilter, dueFilter].some((value) => value !== 'ALL'));

    const resetFilters = () => {
        setAttention(undefined);
        setSearchQuery('');
        setStatusFilter('ALL');
        setPriorityFilter('ALL');
        setOwnerFilter('ALL');
        setListFilter('ALL');
        setDueFilter('ALL');
        setCustomFilter({});
        setPage(1);
    };
    const showAttention = (view: AttentionView) => {
        resetFilters();
        setAttention(view);
        setTaskSort(view === 'overdue' || view === 'dueThisWeek' ? 'dueDate' : 'position');
        taskFiltersRef.current?.scrollIntoView({ block: 'start' });
    };
    const attentionTitle = attentionViews.find(([view]) => view === attention)?.[1];

    const [isCreateTaskModalOpen, setIsCreateTaskModalOpen] = useState(false);
    const [isEditProjectModalOpen, setIsEditProjectModalOpen] = useState(false);
    const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
    const [isMembersModalOpen, setIsMembersModalOpen] = useState(false);

    // Confirm dialog state
    const [confirmDialog, setConfirmDialog] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
        onConfirm: () => void;
        variant?: 'danger' | 'warning' | 'info';
    }>({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: () => { },
        variant: 'danger',
    });

    // ✅ Fetch project details
    const { data: project, isLoading: projectLoading, error: projectError } = useQuery({
        queryKey: ['project', id],
        queryFn: async () => {
            const response = await api.get(`/projects/${id}`);
            return response.data;
        },
        enabled: !!id,
    });

    const canViewReports = Boolean(project?.canManageTaskLists && !project.isDeleted && id && user?.id);
    const showReport = canViewReports && requestedReport;

    // ✅ Fetch project tasks
    const { data: tasksData, isLoading: tasksLoading, isError: tasksError } = useQuery({
        queryKey: ['projectTasks', id, filters, page],
        refetchInterval: attention ? 60000 : false,
        queryFn: async () => {
            const response = await api.get(`/tasks/project/${id}`, { params: { ...filters, page } });
            return response.data;
        },
        enabled: !!id && !showReport,
    });

    // ✅ Fetch project statistics
    const { data: projectStats, isError: statsError } = useQuery({
        queryKey: ['projectStats', id, attentionDate],
        refetchInterval: 60000,
        queryFn: async () => {
            const response = await api.get(`/projects/${id}/stats`, { params: { attentionDate } });
            return response.data;
        },
        enabled: !!id && !showReport,
    });

    // ✅ Extract tasks array
    const tasks = Array.isArray(tasksData) ? tasksData : tasksData?.tasks || [];

    // ✅ Delete project mutation (UNCHANGED - Project API)
    const deleteProjectMutation = useMutation({
        mutationFn: () => api.delete(`/projects/${id}`),
        onSuccess: () => {
            navigate('/projects');
            queryClient.invalidateQueries({ queryKey: ['projects'] });
            showToast.success('Project deleted successfully');
        },
        onError: (error: any) => {
            showToast.error(error.response?.data?.error || 'Failed to delete project');
        },
    });

    // ✅ Update project status mutation (UNCHANGED - Project API)
    const updateProjectStatusMutation = useMutation({
        mutationFn: (status: string) => api.patch(`/projects/${id}`, { status }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['project', id] });
            queryClient.invalidateQueries({ queryKey: ['projects'] });
            showToast.success('Project status updated');
        },
        onError: (error: any) => {
            showToast.error(error.response?.data?.error || 'Failed to update status');
        },
    });

    // ✅ Restore project mutation (UNCHANGED - Project API)
    const restoreProjectMutation = useMutation({
        mutationFn: () => api.post(`/projects/${id}/restore`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['project', id] });
            queryClient.invalidateQueries({ queryKey: ['projects'] });
            showToast.success('Project restored successfully');
        },
        onError: (error: any) => {
            showToast.error(error.response?.data?.error || 'Failed to restore project');
        },
    });

    // ✅ MODIFIED: Delete task mutation (Task API - with Toast)
    const deleteTaskMutation = useMutation({
        mutationFn: (taskId: string) => api.delete(`/tasks/${taskId}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['projectTasks', id] });
            queryClient.invalidateQueries({ queryKey: ['project', id] });
            queryClient.invalidateQueries({ queryKey: ['projectStats', id] });
            showToast.success('Task deleted successfully');
        },
        onError: (error: any) => {
            showToast.error(error.response?.data?.error || 'Failed to delete task');
        },
    });

    // ✅ MODIFIED: Duplicate task mutation (Task API - with Toast)
    const duplicateTaskMutation = useMutation({
        mutationFn: async (task: any) => {
            const response = await api.post('/tasks', {
                title: `${task.title} (Copy)`,
                description: task.description,
                projectId: task.projectId?._id || task.projectId || id,
                taskListId: task.taskListId?._id || task.taskListId,
                priority: task.priority,
                status: 'TODO',
                dueDate: task.dueDate,
                estimatedHours: task.estimatedHours,
                labels: task.labels,
            });
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['projectTasks', id] });
            queryClient.invalidateQueries({ queryKey: ['project', id] });
            queryClient.invalidateQueries({ queryKey: ['projectStats', id] });
            showToast.success('Task duplicated successfully');
        },
        onError: (error: any) => {
            showToast.error(error.response?.data?.error || 'Failed to duplicate task');
        },
    });

    // ✅ MODIFIED: Update task status mutation (Task API - with Toast)
    const updateStatusMutation = useMutation({
        mutationFn: ({ taskId, status }: { taskId: string; status: string }) =>
            api.patch(`/tasks/${taskId}/status`, { status }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['projectTasks', id] });
            queryClient.invalidateQueries({ queryKey: ['project', id] });
            queryClient.invalidateQueries({ queryKey: ['projectStats', id] });
            queryClient.invalidateQueries({ queryKey: ['kanbanBoard'] });
            queryClient.invalidateQueries({ queryKey: ['myTasks'] });
            queryClient.invalidateQueries({ queryKey: ['task'] });
            showToast.success('Task status updated');
        },
        onError: (error: any) => {
            showToast.error(error.response?.data?.error || 'Failed to update status');
        },
    });

    // ✅ Filtered tasks
    const groupedTasks = new Map<string, { id: string; name: string; position: number; tasks: any[] }>();
    if (groupByList) {
        for (const task of tasks) {
            const list = task.taskListId;
            const id = list?._id || '';
            if (!groupedTasks.has(id)) groupedTasks.set(id, {
                id, name: list?.name || 'No task list', position: list?.position ?? Infinity, tasks: [],
            });
            groupedTasks.get(id)!.tasks.push(task);
        }
    }
    const taskGroups = groupByList
        ? [...groupedTasks.values()].sort((left, right) => left.position - right.position)
        : [{ id: '', name: '', tasks }];
    const stats = {
        total: projectStats?.totalTasks ?? 0,
        todo: projectStats?.statusCounts?.TODO ?? 0,
        inProgress: projectStats?.statusCounts?.IN_PROGRESS ?? 0,
        review: projectStats?.statusCounts?.REVIEW ?? 0,
        done: projectStats?.statusCounts?.DONE ?? 0,
        blocked: projectStats?.statusCounts?.BLOCKED ?? 0,
    };

    // Helper functions
    const getPriorityColor = (priority: string) => {
        const colors: any = {
            URGENT: 'danger',
            HIGH: 'warning',
            MEDIUM: 'info',
            LOW: 'default',
        };
        return colors[priority] || 'default';
    };

    const getStatusColor = (status: string) => {
        const colors: any = {
            DONE: 'success',
            IN_PROGRESS: 'info',
            REVIEW: 'warning',
            TODO: 'default',
            BLOCKED: 'danger',
        };
        return colors[status] || 'default';
    };

    const getHealthColor = (health: string) => {
        const colors: any = {
            ON_TRACK: 'text-green-600',
            AT_RISK: 'text-yellow-600',
            DELAYED: 'text-red-600',
        };
        return colors[health] || 'text-gray-500';
    };

    const getHealthBadge = (health: string) => {
        const badges: any = {
            ON_TRACK: 'success',
            AT_RISK: 'warning',
            DELAYED: 'danger',
        };
        return badges[health] || 'default';
    };

    const canManage = project?.canManage ?? false;
    const canCreateTask = project?.canCreateTask ?? false;

    // ✅ MODIFIED: Project actions menu (with ConfirmDialog)
    const projectMenuItems = [
        canManage && {
            label: 'Edit Project',
            icon: <Edit className="w-4 h-4" />,
            onClick: () => setIsEditProjectModalOpen(true),
        },
        canManage && {
            label: 'Manage Members',
            icon: <UserPlus className="w-4 h-4" />,
            onClick: () => setIsMembersModalOpen(true),
        },
        canManage &&
        user?.role === 'Administrator' &&
        (project?.status === 'ARCHIVED'
            ? {
                label: 'Unarchive Project',
                icon: <RefreshCw className="w-4 h-4" />,
                onClick: () => {
                    setConfirmDialog({
                        isOpen: true,
                        title: 'Unarchive Project',
                        message: 'Unarchive this project?',
                        onConfirm: () => updateProjectStatusMutation.mutate('ACTIVE'),
                        variant: 'info',
                    });
                },
            }
            : {
                label: 'Archive Project',
                icon: <Archive className="w-4 h-4" />,
                onClick: () => {
                    setConfirmDialog({
                        isOpen: true,
                        title: 'Archive Project',
                        message: 'Archive this project? Tasks will be preserved.',
                        onConfirm: () => updateProjectStatusMutation.mutate('ARCHIVED'),
                        variant: 'warning',
                    });
                },
            }),
        user?.role === 'Administrator' && {
            label: 'Delete Project',
            icon: <Trash2 className="w-4 h-4" />,
            onClick: () => {
                setConfirmDialog({
                    isOpen: true,
                    title: 'Delete Project',
                    message: 'Are you sure? This will permanently delete the project and all its tasks. This action cannot be undone.',
                    onConfirm: () => deleteProjectMutation.mutate(),
                    variant: 'danger',
                });
            },
            variant: 'danger' as const,
        },
    ].filter(Boolean) as any;

    // ✅ MODIFIED: Task actions menu (with ConfirmDialog)
    const getTaskMenuItems = (task: any) => [
        {
            label: 'View Details',
            icon: <Settings className="w-4 h-4" />,
            onClick: () => setSelectedTaskId(task._id),
        },
        {
            label: 'Duplicate Task',
            icon: <Copy className="w-4 h-4" />,
            onClick: () => {
                setConfirmDialog({
                    isOpen: true,
                    title: 'Duplicate Task',
                    message: `Duplicate task "${task.title}"?`,
                    onConfirm: () => duplicateTaskMutation.mutate(task),
                    variant: 'info',
                });
            },
        },
        {
            label: 'Delete Task',
            icon: <Trash2 className="w-4 h-4" />,
            onClick: () => {
                setConfirmDialog({
                    isOpen: true,
                    title: 'Delete Task',
                    message: `Delete task "${task.title}"?`,
                    onConfirm: () => deleteTaskMutation.mutate(task._id),
                    variant: 'danger',
                });
            },
            variant: 'danger' as const,
        },
    ];

    // Loading state
    if (projectLoading) {
        return (
            <div className="flex items-center justify-center h-96">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-sm text-gray-500">Loading project...</p>
                </div>
            </div>
        );
    }

    // Error or not found state
    if (projectError || !project) {
        return (
            <div className="flex flex-col items-center justify-center h-96 text-center">
                <AlertCircle className="w-16 h-16 text-gray-400 mb-4" />
                <h2 className="text-xl font-semibold text-gray-900 mb-2">Project Not Found</h2>
                <p className="text-gray-600 mb-6">
                    This project doesn't exist or you don't have access to view it.
                </p>
                <Button variant="secondary" onClick={() => navigate('/projects')}>
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Projects
                </Button>
            </div>
        );
    }

    return (
        <>
            <div className="space-y-6">
                {/* Header */}
                <div>
                    <button
                        onClick={() => navigate('/projects')}
                        className="flex items-center text-sm text-gray-600 hover:text-gray-900 mb-4 transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4 mr-1" />
                        Back to Projects
                    </button>

                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <div className="flex items-center space-x-3 mb-2">
                                <div
                                    className="w-12 h-12 rounded-xl flex items-center justify-center"
                                    style={{ backgroundColor: project.color || '#ECFDF3' }}
                                >
                                    <Target className="w-6 h-6 text-green-700" />
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500 font-mono mb-1">{project.projectKey || 'NO-KEY'}</p>
                                    <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
                                </div>
                            </div>

                            {/* Badges Row */}
                            <div className="flex items-center gap-2 mt-3">
                                {project.isDeleted ? (
                                    <>
                                        <Badge variant="danger" size="md">
                                            DELETED
                                        </Badge>
                                        {user?.role === 'Administrator' && (
                                            <Button
                                                variant="primary"
                                                size="sm"
                                                onClick={() => {
                                                    setConfirmDialog({
                                                        isOpen: true,
                                                        title: 'Restore Project',
                                                        message: `Restore project "${project.name}"?`,
                                                        onConfirm: () => restoreProjectMutation.mutate(),
                                                        variant: 'info',
                                                    });
                                                }}
                                                isLoading={restoreProjectMutation.isPending}
                                            >
                                                <RefreshCw className="w-3 h-3 mr-1" />
                                                Restore
                                            </Button>
                                        )}
                                    </>
                                ) : (
                                    <>
                                        <Badge variant={getStatusColor(project.status)} size="md">
                                            {project.status}
                                        </Badge>
                                        {project.health && (
                                            <Badge variant={getHealthBadge(project.health)} size="md">
                                                <TrendingUp className={`w-3 h-3 mr-1 ${getHealthColor(project.health)}`} />
                                                {project.health.replace('_', ' ')}
                                            </Badge>
                                        )}
                                        <Badge variant={getPriorityColor(project.priority)} size="md">
                                            {project.priority} Priority
                                        </Badge>
                                        {project.type && (
                                            <Badge variant="info" size="md">
                                                {project.type}
                                            </Badge>
                                        )}
                                    </>
                                )}
                            </div>

                            {project.description && (
                                <p className="text-sm text-gray-600 mt-3 max-w-3xl">{project.description}</p>
                            )}
                        </div>

                        <div className="flex items-center space-x-2">
                            {canCreateTask && !project.isDeleted && (
                                <Button variant="primary" size="md" onClick={() => setIsCreateTaskModalOpen(true)}>
                                    <Plus className="w-4 h-4 mr-2" />
                                    New Task
                                </Button>
                            )}
                            {projectMenuItems.length > 0 && (
                                <DropdownMenu
                                    items={projectMenuItems}
                                    align="right"
                                    trigger={
                                        <Button variant="secondary" size="md">
                                            <MoreVertical className="w-4 h-4" />
                                        </Button>
                                    }
                                />
                            )}
                        </div>
                    </div>
                </div>

                {canViewReports && <nav aria-label="Project sections" className="flex gap-2 border-b border-gray-200 pb-1">
                    <Button type="button" size="sm" variant={showReport ? 'ghost' : 'secondary'}
                        aria-current={showReport ? undefined : 'page'} onClick={() => selectTab(false)}>Overview</Button>
                    <Button type="button" size="sm" variant={showReport ? 'secondary' : 'ghost'}
                        aria-current={showReport ? 'page' : undefined} onClick={() => selectTab(true)}>Reports</Button>
                </nav>}

                {showReport ? (
                    <ProjectWorkflowReport key={id} projectId={id!} userId={user!.id} onOpenTask={setSelectedTaskId} />
                ) : <>
                {/* Statistics Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Card padding="md" className="border border-blue-100 bg-blue-50">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs text-blue-600 font-medium mb-1">Total Tasks</p>
                                <p className="text-2xl font-bold text-blue-700">{stats.total}</p>
                            </div>
                            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                                <BarChart3 className="w-6 h-6 text-blue-600" />
                            </div>
                        </div>
                    </Card>

                    <Card padding="md" className="border border-green-100 bg-green-50">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs text-green-600 font-medium mb-1">Completed</p>
                                <p className="text-2xl font-bold text-green-700">{stats.done}</p>
                            </div>
                            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                                <CheckCircle2 className="w-6 h-6 text-green-600" />
                            </div>
                        </div>
                    </Card>

                    <Card padding="md" className="border border-purple-100 bg-purple-50">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs text-purple-600 font-medium mb-1">In Progress</p>
                                <p className="text-2xl font-bold text-purple-700">{stats.inProgress}</p>
                            </div>
                            <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                                <Clock className="w-6 h-6 text-purple-600" />
                            </div>
                        </div>
                    </Card>

                    <Card padding="md" className="border border-gray-100 bg-gray-50">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs text-gray-600 font-medium mb-1">To Do</p>
                                <p className="text-2xl font-bold text-gray-700">{stats.todo}</p>
                            </div>
                            <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center">
                                <AlertCircle className="w-6 h-6 text-gray-600" />
                            </div>
                        </div>
                    </Card>
                </div>

                {(!projectStats || projectStats.attentionCounts) && (
                    <ProjectAttention counts={projectStats?.attentionCounts} selected={attention}
                        onSelect={showAttention} unavailable={statsError} />
                )}

                {/* Progress Bar */}
                {typeof project.progress === 'number' && (
                    <Card padding="md">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-semibold text-gray-900">Project Progress</h3>
                            <span className="text-sm font-medium text-gray-700">{project.progress}%</span>
                        </div>
                        <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                            <div
                                className="h-3 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full transition-all duration-500"
                                style={{ width: `${project.progress}%` }}
                            />
                        </div>
                        <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
                            <span>
                                {stats.done} of {stats.total} tasks completed
                            </span>
                            {projectStats?.onTimeCompletionRate !== undefined && (
                                <span>{Math.round(projectStats.onTimeCompletionRate)}% on-time delivery</span>
                            )}
                        </div>
                    </Card>
                )}

                {(project.health || project.startDate || project.endDate) && (
                    <Card padding="md">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {project.health && (
                                <div>
                                    <label className="text-xs text-gray-500 block mb-1.5">Project Health</label>
                                    <div className="flex items-center gap-2">
                                        <TrendingUp className={`w-4 h-4 ${getHealthColor(project.health)}`} />
                                        <span className={`text-sm font-semibold ${getHealthColor(project.health)}`}>
                                            {project.health.replace('_', ' ')}
                                        </span>
                                    </div>
                                </div>
                            )}

                            {project.startDate && (
                                <div>
                                    <label className="text-xs text-gray-500 block mb-1.5">Start Date</label>
                                    <div className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-gray-400" />
                                        <span className="text-sm text-gray-700">
                                            {new Date(project.startDate).toLocaleDateString('en-US', {
                                                month: 'short',
                                                day: 'numeric',
                                                year: 'numeric',
                                            })}
                                        </span>
                                    </div>
                                </div>
                            )}

                            {project.endDate && (
                                <div>
                                    <label className="text-xs text-gray-500 block mb-1.5">End Date</label>
                                    <div className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-gray-400" />
                                        <span className="text-sm text-gray-700">
                                            {new Date(project.endDate).toLocaleDateString('en-US', {
                                                month: 'short',
                                                day: 'numeric',
                                                year: 'numeric',
                                            })}
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>
                    </Card>
                )}

                {project.canManageTaskLists && !project.isDeleted && (
                    <ProjectTaskSettings key={id} projectId={id!} lists={taskLists}
                        defaultReviewerId={project.defaultReviewerId} members={project.members || []} />
                )}

                {projectStats?.attentionCounts && (
                    <ProjectPlan key={id} projectId={id!} canManage={Boolean(project.canManageTaskLists && !project.isDeleted)}
                        today={attentionDate} onOpenTask={setSelectedTaskId} onOpenList={(listId) => {
                            resetFilters();
                            setListFilter(listId);
                            taskFiltersRef.current?.scrollIntoView({ block: 'start' });
                        }} />
                )}

                {id && project.canManageTaskLists && !project.isDeleted && !project.isArchived && project.status !== 'ARCHIVED' && (
                    <div className="space-y-3">
                        <TaskFieldSettings key={id} projectId={id} fields={customFields} />
                        <ProjectTaskAutomation key={id} projectId={id} />
                    </div>
                )}

                {/* Filters & Search */}
                <div ref={taskFiltersRef} className="scroll-mt-4">
                <Card padding="md">
                    <div className="space-y-4">
                        {/* Search */}
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <Input
                                type="text"
                                placeholder="Search tasks..."
                                value={searchQuery}
                                onChange={(e) => { setPage(1); setSearchQuery(e.target.value); }}
                                className="pl-10 pr-10"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => { setPage(1); setSearchQuery(''); }}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>

                        {/* Filters */}
                        <div className="flex flex-wrap items-center gap-3">
                            <Filter className="w-4 h-4 text-gray-500" />
                            <select
                                value={statusFilter}
                                onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }}
                                className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            >
                                <option value="ALL">All statuses</option>
                                {taskStatuses.map(([status, label]) => <option key={status} value={status}>{label}</option>)}
                            </select>

                            <select
                                value={priorityFilter}
                                onChange={(e) => { setPage(1); setPriorityFilter(e.target.value); }}
                                className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            >
                                <option value="ALL">All Priority</option>
                                <option value="URGENT">Urgent</option>
                                <option value="HIGH">High</option>
                                <option value="MEDIUM">Medium</option>
                                <option value="LOW">Low</option>
                            </select>

                            <select aria-label="Filter by owner" value={ownerFilter}
                                onChange={(event) => { setOwnerFilter(event.target.value); setPage(1); }}
                                className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
                                <option value="ALL">All owners</option><option value="me">Assigned to me</option>
                                <option value="none">Unassigned</option>
                                {project.members?.filter((member: any) => member.userId).map((member: any) =>
                                    <option key={member.userId._id} value={member.userId._id}>{member.userId.name}</option>)}
                            </select>
                            <select aria-label="Filter by task list" value={listFilter}
                                onChange={(event) => { setListFilter(event.target.value); setPage(1); }}
                                className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
                                <option value="ALL">All task lists</option><option value="none">No task list</option>
                                {taskLists.map((list) => <option key={list._id} value={list._id}>{list.name}</option>)}
                            </select>
                            <select aria-label="Filter by due date" value={dueFilter}
                                onChange={(event) => { setDueFilter(event.target.value); setPage(1); }}
                                className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
                                {dueDateOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                            <select aria-label="Sort tasks" value={taskSort}
                                onChange={(event) => { setTaskSort(event.target.value); setPage(1); }}
                                className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
                                <option value="position">Board order</option><option value="dueDate">Due date</option>
                                <option value="priority">Highest priority</option>
                            </select>
                            <Button size="sm" variant="secondary" onClick={() => setGroupByList(!groupByList)}>
                                {groupByList ? 'Flat list' : 'Group by task list'}
                            </Button>
                            {attentionTitle && <span className="rounded bg-blue-50 px-2 py-1 text-xs text-blue-800">{attentionTitle}</span>}
                            {hasFilters && <button type="button" className="text-sm text-blue-700" onClick={resetFilters}>Clear filters</button>}
                            <span className="ml-auto text-sm text-gray-500">{tasksData?.pagination?.totalCount ?? 0} tasks</span>
                        </div>
                        {id && !project.isDeleted && projectStats?.attentionCounts && (
                            <ProjectTaskCsv key={id} projectId={id} projectKey={project.projectKey} filters={filters}
                                canImport={Boolean(project.canManageTaskLists && !project.isArchived && project.status !== 'ARCHIVED')} />
                        )}
                        <TaskFieldFilter key={`${id}:${customFilter.customField || ''}:${customFilter.customValue || ''}`}
                            fields={customFields} active={customFilter} onApply={(field) => { setCustomFilter(field); setPage(1); }} />
                        {id && user?.id && projectStats?.attentionCounts && (
                            <SavedTaskViews key={`${id}:${user.id}`} projectId={id} userId={user.id}
                                onApply={applyView} filters={{ search: searchQuery, status: statusFilter, priority: priorityFilter,
                                    owner: ownerFilter, taskList: listFilter, due: dueFilter, attention: attention || '',
                                    sort: taskSort, grouped: groupByList, ...customFilter }} />
                        )}
                    </div>
                </Card>

                </div>

                {id && project.canManageTaskLists && !project.isDeleted && (
                    <ProjectBulkActions key={id} projectId={id} selected={selected} members={project.members || []}
                        onClear={() => setSelected([])}
                        onResults={(handled) => setSelection((current) => current.projectId === id
                            ? { projectId: id, ids: current.ids.filter((taskId) => !handled.includes(taskId)) }
                            : current)} />
                )}

                {/* Tasks List */}
                {tasksLoading ? (
                    <Card padding="lg">
                        <div className="text-center py-12">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3"></div>
                            <p className="text-sm text-gray-500">Loading tasks...</p>
                        </div>
                    </Card>
                ) : tasksError ? (
                    <Card padding="md"><p role="status" className="text-sm text-gray-600">Unable to load project tasks.</p></Card>
                ) : tasks.length > 0 ? (
                    <div className="space-y-3">
                        {taskGroups.map((group) => (
                          <section key={group.id} className="space-y-3">
                            {group.name && <h3 className="font-semibold text-gray-800">{group.name}</h3>}
                            {group.tasks.map((task: any) => (
                            <Card
                                key={task._id}
                                padding="md"
                                className="hover:shadow-md transition-all cursor-pointer border border-gray-100 group"
                                onClick={() => setSelectedTaskId(task._id)}
                            >
                                <div className="flex items-start justify-between">
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-start gap-3">
                                            {project.canManageTaskLists && !project.isDeleted && (
                                                <input type="checkbox" aria-label={`Select ${task.title}`}
                                                    checked={selected.includes(task._id)}
                                                    disabled={selected.length >= 100 && !selected.includes(task._id)}
                                                    onClick={(event) => event.stopPropagation()}
                                                    onChange={() => toggleSelected(task._id)}
                                                    className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600" />
                                            )}
                                            {/* Quick Status Selector */}
                                            <select
                                                value={task.status}
                                                onChange={(e) => {
                                                    e.stopPropagation();
                                                    updateStatusMutation.mutate({
                                                        taskId: task._id,
                                                        status: e.target.value,
                                                    });
                                                }}
                                                onClick={(e) => e.stopPropagation()}
                                                disabled={updateStatusMutation.isPending || !task.canChangeStatus || isReviewStatus(task.status)}
                                                className="px-2 py-1 text-xs border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                            >
                                                {taskStatuses.filter(([status]) => status === task.status || (!isReviewStatus(status) && status !== 'CANCELED'))
                                                    .map(([status, label]) => <option key={status} value={status}
                                                        disabled={status === 'IN_PROGRESS' && !task.assigneeId && task.status !== status}>
                                                        {status === 'IN_PROGRESS' && !task.assigneeId && task.status !== status ? 'In Progress (owner required)' : label}
                                                    </option>)}
                                            </select>

                                            <div className="flex-1 min-w-0">
                                                <h3 className="text-sm font-semibold text-gray-900 mb-1 line-clamp-1">{task.title}</h3>
                                                {task.description && (
                                                    <p className="text-xs text-gray-600 line-clamp-1 mb-2">{task.description}</p>
                                                )}

                                                {attention === 'blocked' && Boolean(task.attentionBlockers?.length) && (
                                                    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                                                        <span className="text-gray-600">Waiting for</span>
                                                        {task.attentionBlockers.map((blocker: { id: string; title: string }) => (
                                                            <Link key={blocker.id} to={`/tasks/${blocker.id}`}
                                                                className="font-medium text-blue-700 hover:underline"
                                                                onClick={(event) => {
                                                                    event.stopPropagation();
                                                                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                                                                    event.preventDefault();
                                                                    setSelectedTaskId(blocker.id);
                                                                }}>{blocker.title}</Link>
                                                        ))}
                                                    </div>
                                                )}
                                                {attention === 'review' && (
                                                    <p className="mb-2 text-xs text-gray-600">
                                                        Reviewer: {task.reviewerId?.name || 'Unassigned'} ·{' '}
                                                        <span title={task.reviewSubmittedAt ? new Date(task.reviewSubmittedAt).toLocaleString() : undefined}>
                                                            {getReviewWait(task.reviewSubmittedAt, now)}
                                                        </span>
                                                    </p>
                                                )}
                                                <div className="flex items-center gap-3 flex-wrap">
                                                    <Badge variant={getPriorityColor(task.priority)} size="sm">
                                                        {task.priority}
                                                    </Badge>
                                                    <Badge variant={getStatusColor(task.status)} size="sm">
                                                        {task.status.replace('_', ' ')}
                                                    </Badge>
                                                    {task.assigneeId && (
                                                        <div className="flex items-center text-xs text-gray-600">
                                                            <Users className="w-3 h-3 mr-1" />
                                                            {task.assigneeId.name}
                                                        </div>
                                                    )}
                                                    {task.dueDate && <DeadlineBadge dueDate={task.dueDate} status={task.status} size="sm" />}
                                                    {task.labels && task.labels.length > 0 && (
                                                        <div className="flex gap-1">
                                                            {task.labels.slice(0, 2).map((label: string, idx: number) => (
                                                                <span key={idx} className="px-1.5 py-0.5 text-xs bg-gray-100 text-gray-600 rounded">
                                                                    {label}
                                                                </span>
                                                            ))}
                                                            {task.labels.length > 2 && (
                                                                <span className="text-xs text-gray-400">+{task.labels.length - 2}</span>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center space-x-2 ml-4">
                                        <DropdownMenu
                                            items={getTaskMenuItems(task)}
                                            align="right"
                                            trigger={
                                                <button
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                                >
                                                    <MoreVertical className="w-4 h-4" />
                                                </button>
                                            }
                                        />
                                    </div>
                                </div>
                            </Card>
                            ))}
                          </section>
                        ))}
                    </div>
                ) : (
                    <Card padding="lg">
                        <div className="text-center py-16">
                            <AlertCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                            <h3 className="text-lg font-semibold text-gray-900 mb-2">No tasks found</h3>
                            <p className="text-sm text-gray-500 mb-6">
                                {hasFilters
                                    ? 'Try adjusting your filters'
                                    : 'Get started by creating your first task'}
                            </p>
                            {canCreateTask && !project.isDeleted && (
                                <Button variant="primary" size="md" onClick={() => setIsCreateTaskModalOpen(true)}>
                                    <Plus className="w-4 h-4 mr-2" />
                                    Create Task
                                </Button>
                            )}
                        </div>
                    </Card>
                )}

                <TaskPagination page={tasksData?.pagination} onPage={setPage} />
                </>}

                {/* Modals */}
                <CreateTaskModal isOpen={isCreateTaskModalOpen} onClose={() => setIsCreateTaskModalOpen(false)} defaultProjectId={id!} />

                {isEditProjectModalOpen && (
                    <EditProjectModal isOpen={isEditProjectModalOpen} onClose={() => setIsEditProjectModalOpen(false)} project={project} />
                )}

                {selectedTaskId && <TaskDetailModal isOpen={!!selectedTaskId} onClose={() => setSelectedTaskId(null)} taskId={selectedTaskId} />}

                {isMembersModalOpen && <ProjectMembersModal isOpen={isMembersModalOpen} onClose={() => setIsMembersModalOpen(false)} projectId={id!} />}
            </div>

            {/* Confirm Dialog */}
            <ConfirmDialog
                isOpen={confirmDialog.isOpen}
                onClose={() => setConfirmDialog({ ...confirmDialog, isOpen: false })}
                onConfirm={confirmDialog.onConfirm}
                title={confirmDialog.title}
                message={confirmDialog.message}
                variant={confirmDialog.variant}
            />
        </>
    );
}
