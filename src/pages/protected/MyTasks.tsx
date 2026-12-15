import { dueDateOptions, dueDateParams, isReviewStatus, taskStatuses } from '../../lib/taskViews';
import TaskPagination from '../../components/ui/TaskPagination';
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../../lib/api";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import {
    Search,
    Plus,
    Calendar,
    User,
    ChevronDown,
    ChevronUp,
    Trash2,
    X,
} from "lucide-react";
import CreateTaskModal from "../../components/ui/CreateTaskModal";
import TaskDetailModal from "../../components/modals/TaskDetailModal";
import DeadlineBadge from "./TaskManager/DeadlineBadge";
import { useAppSelector } from "../../store/hooks";
import { showToast } from "../../lib/toast";
import ConfirmDialog from "../../components/ui/ConfirmDialog";

export default function MyTasks() {
    const user = useAppSelector((state) => state.auth.user);
    const queryClient = useQueryClient();

    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
    const [priorityFilter, setPriorityFilter] = useState('ALL');
    const [sortBy, setSortBy] = useState<'dueDate' | 'priority' | 'createdAt'>('dueDate');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
    const [groupBy, setGroupBy] = useState<'none' | 'status' | 'priority' | 'project'>('none');
    const [selectedTasks, setSelectedTasks] = useState<string[]>([]);

    const [view, setView] = useState<'tasks' | 'reviews' | 'subtasks'>('tasks');
    const reviewQueue = view === 'reviews';
    const subtaskQueue = view === 'subtasks';
    const [page, setPage] = useState(1);
    const [dueFilter, setDueFilter] = useState('ALL');
    const filters = {
        search: searchQuery || undefined,
        status: view !== 'tasks' || statusFilter === 'ALL' ? undefined : statusFilter,
        priority: priorityFilter === 'ALL' ? undefined : priorityFilter,
        sortBy,
        sortOrder,
        ...(!subtaskQueue && dueDateParams(dueFilter)),
    };
    const changePage = (next: number) => { setPage(next); setSelectedTasks([]); };
    const changeQueue = (next: typeof view) => {
        if (next === view) return;
        setView(next);
        setSearchQuery('');
        setStatusFilter('ALL');
        setPriorityFilter('ALL');
        setDueFilter('ALL');
        changePage(1);
    };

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

    // ✅ Fetch my tasks
    const { data: tasksResponse, isLoading } = useQuery({
        queryKey: [subtaskQueue ? 'mySubtasks' : reviewQueue ? 'myReviews' : 'myTasks', user?.id, filters, page],
        queryFn: async () => {
            const response = await api.get(subtaskQueue ? '/tasks/my-subtasks' : reviewQueue ? '/tasks/my-reviews' : '/tasks/my-tasks', { params: { ...filters, page } });
            return response.data;
        },
        staleTime: 0,
        refetchInterval: 30000,
    });

    // Extract tasks from response object
    const tasks: any[] = tasksResponse?.tasks || [];
    const pagination = tasksResponse?.pagination;


    // ✅ MODIFIED: Update status mutation (with Toast)
    const updateStatusMutation = useMutation({
        mutationFn: ({ taskId, status }: { taskId: string; status: string }) =>
            api.patch(`/tasks/${taskId}/status`, { status }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['myTasks'] });
            queryClient.invalidateQueries({ queryKey: ['projectTasks'] });
            queryClient.invalidateQueries({ queryKey: ['projectStats'] });
            queryClient.invalidateQueries({ queryKey: ['kanbanBoard'] });
            queryClient.invalidateQueries({ queryKey: ['task'] });
            showToast.success('Task status updated');
        },
        onError: (error: any) => {
            showToast.error(error.response?.data?.error || 'Failed to update task status');
        },
    });

    // ✅ MODIFIED: Delete task mutation (with Toast)
    const deleteTaskMutation = useMutation({
        mutationFn: (taskId: string) => api.delete(`/tasks/${taskId}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['myTasks'] });
            showToast.success('Task deleted successfully');
        },
        onError: (error: any) => {
            showToast.error(error.response?.data?.error || 'Failed to delete task');
        },
    });

    // Filtered tasks
    const sortedTasks = tasks;

    // Group tasks
    const groupedTasks: Record<string, any[]> = {};
    if (groupBy === 'none') {
        groupedTasks['All Tasks'] = sortedTasks;
    } else if (groupBy === 'status') {
        sortedTasks.forEach((task) => {
            const key = task.status.replace('_', ' ');
            if (!groupedTasks[key]) groupedTasks[key] = [];
            groupedTasks[key].push(task);
        });
    } else if (groupBy === 'priority') {
        sortedTasks.forEach((task) => {
            const key = task.priority;
            if (!groupedTasks[key]) groupedTasks[key] = [];
            groupedTasks[key].push(task);
        });
    } else if (groupBy === 'project') {
        sortedTasks.forEach((task) => {
            const key = task.projectId?.name || 'No Project';
            if (!groupedTasks[key]) groupedTasks[key] = [];
            groupedTasks[key].push(task);
        });
    }

    const toggleTaskSelection = (taskId: string) => {
        setSelectedTasks((prev) =>
            prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
        );
    };

    const handleBulkStatusUpdate = (status: string) => {
        if (view !== 'tasks') return;
        selectedTasks.forEach((taskId) => {
            updateStatusMutation.mutate({ taskId, status });
        });
        setSelectedTasks([]);
    };

    const statusOptions = ['ALL', ...taskStatuses.map(([status]) => status)];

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
        };
        return colors[status] || 'default';
    };

    return (
        <>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">My Tasks</h1>
                        <p className="text-gray-600 text-sm mt-1">
                            Showing {sortedTasks?.length || 0} of {pagination?.totalCount || tasks?.length || 0} {subtaskQueue ? 'parent tasks' : 'tasks'}
                            {(searchQuery || statusFilter !== 'ALL' || priorityFilter !== 'ALL') && ' (filtered)'}
                        </p>
                    </div>
                    <Button variant="primary" size="md" onClick={() => setIsCreateModalOpen(true)}>
                        <Plus className="w-4 h-4 mr-2" />
                        New Task
                    </Button>
                </div>

                {/* Enhanced Filters */}
                <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant={view === 'tasks' ? 'primary' : 'secondary'} onClick={() => changeQueue('tasks')}>My tasks</Button>
                    <Button size="sm" variant={reviewQueue ? 'primary' : 'secondary'} onClick={() => changeQueue('reviews')}>Needs my review</Button>
                    <Button size="sm" variant={subtaskQueue ? 'primary' : 'secondary'} onClick={() => changeQueue('subtasks')}>My subtasks</Button>
                    {!subtaskQueue && <select aria-label="Filter by due date" value={dueFilter}
                        onChange={(event) => { changePage(1); setDueFilter(event.target.value); }}
                        className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
                        {dueDateOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>}
                </div>

                <Card padding="md">
                    <div className="space-y-3">
                        {/* Search */}
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <Input
                                type="text"
                                placeholder="Search tasks or projects..."
                                value={searchQuery}
                                onChange={(e) => { changePage(1); setSearchQuery(e.target.value); }}
                                className="pl-10"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => { changePage(1); setSearchQuery(''); }}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>

                        {/* Filters Row */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                            {/* Status Filter */}
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Status</label>
                                <select
                                    value={reviewQueue ? 'REVIEW' : statusFilter}
                                    disabled={view !== 'tasks'}
                                    onChange={(e) => { changePage(1); setStatusFilter(e.target.value); }}
                                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                >
                                    {statusOptions.map((status) => (
                                        <option key={status} value={status}>
                                            {status === 'ALL' ? 'All Status' : status.replace('_', ' ')}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Priority Filter */}
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Priority</label>
                                <select
                                    value={priorityFilter}
                                    onChange={(e) => { changePage(1); setPriorityFilter(e.target.value); }}
                                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="ALL">All Priorities</option>
                                    <option value="URGENT">Urgent</option>
                                    <option value="HIGH">High</option>
                                    <option value="MEDIUM">Medium</option>
                                    <option value="LOW">Low</option>
                                </select>
                            </div>

                            {/* Sort By with Order Toggle */}
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Sort By</label>
                                <div className="flex gap-2">
                                    <select
                                        value={sortBy}
                                        onChange={(e) => { changePage(1); setSortBy(e.target.value as typeof sortBy); }}
                                        className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="dueDate">Due Date</option>
                                        <option value="priority">Priority</option>
                                        <option value="createdAt">Created Date</option>
                                    </select>
                                    <button
                                        onClick={() => { changePage(1); setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc'); }}
                                        className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                                        title={sortOrder === 'asc' ? 'Sort Ascending' : 'Sort Descending'}
                                    >
                                        {sortOrder === 'asc' ? (
                                            <ChevronUp className="w-4 h-4" />
                                        ) : (
                                            <ChevronDown className="w-4 h-4" />
                                        )}
                                    </button>
                                </div>
                            </div>

                            {/* Group By */}
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Group By</label>
                                <select
                                    value={groupBy}
                                    onChange={(e) => setGroupBy(e.target.value as any)}
                                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="none">No Grouping</option>
                                    <option value="status">Status</option>
                                    <option value="priority">Priority</option>
                                    <option value="project">Project</option>
                                </select>
                            </div>
                        </div>

                        {/* Bulk Actions - show when tasks selected */}
                        {view === 'tasks' && selectedTasks.length > 0 && (
                            <div className="flex items-center justify-between p-3 bg-blue-50 border border-blue-200 rounded-lg">
                                <span className="text-sm font-medium text-blue-700">
                                    {selectedTasks.length} task{selectedTasks.length > 1 ? 's' : ''} selected
                                </span>
                                <div className="flex items-center gap-2">
                                    <select
                                        onChange={(e) => {
                                            if (e.target.value) {
                                                handleBulkStatusUpdate(e.target.value);
                                                e.target.value = '';
                                            }
                                        }}
                                        className="px-3 py-1.5 text-xs border border-blue-300 rounded-lg bg-white"
                                    >
                                        <option value="">Change status</option>
                                        {taskStatuses.filter(([status]) => !isReviewStatus(status) && status !== 'CANCELED')
                                            .map(([status, label]) => <option key={status} value={status}>{label}</option>)}
                                    </select>
                                    <Button variant="secondary" size="sm" onClick={() => setSelectedTasks([])}>
                                        Clear
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                </Card>

                {/* Active Filters Indicator */}
                {(searchQuery || statusFilter !== 'ALL' || priorityFilter !== 'ALL' || groupBy !== 'none') && (
                    <div className="flex items-center gap-2 text-sm">
                        <span className="text-gray-600">Active filters:</span>
                        {searchQuery && (
                            <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-md flex items-center gap-1">
                                Search: "{searchQuery}"
                                <button onClick={() => { changePage(1); setSearchQuery(''); }} className="hover:text-blue-900">
                                    <X className="w-3 h-3" />
                                </button>
                            </span>
                        )}
                        {statusFilter !== 'ALL' && (
                            <span className="px-2 py-1 bg-green-100 text-green-700 rounded-md flex items-center gap-1">
                                Status: {statusFilter.replace('_', ' ')}
                                <button onClick={() => { changePage(1); setStatusFilter('ALL'); }} className="hover:text-green-900">
                                    <X className="w-3 h-3" />
                                </button>
                            </span>
                        )}
                        {priorityFilter !== 'ALL' && (
                            <span className="px-2 py-1 bg-orange-100 text-orange-700 rounded-md flex items-center gap-1">
                                Priority: {priorityFilter}
                                <button onClick={() => { changePage(1); setPriorityFilter('ALL'); }} className="hover:text-orange-900">
                                    <X className="w-3 h-3" />
                                </button>
                            </span>
                        )}
                        {groupBy !== 'none' && (
                            <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded-md flex items-center gap-1">
                                Grouped by: {groupBy}
                                <button onClick={() => setGroupBy('none')} className="hover:text-purple-900">
                                    <X className="w-3 h-3" />
                                </button>
                            </span>
                        )}
                        <button
                            onClick={() => {
                                changePage(1);
                                setDueFilter('ALL');
                                setSearchQuery('');
                                setStatusFilter('ALL');
                                setPriorityFilter('ALL');
                                setGroupBy('none');
                            }}
                            className="ml-2 text-xs text-blue-600 hover:text-blue-700 font-medium"
                        >
                            Clear all
                        </button>
                    </div>
                )}

                {/* Task List with Grouping */}
                <div className="space-y-4">
                    {isLoading ? (
                        <Card padding="lg">
                            <div className="text-center py-8">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                                <p className="text-sm text-gray-500 mt-3">Loading tasks...</p>
                            </div>
                        </Card>
                    ) : Object.keys(groupedTasks).length > 0 && sortedTasks.length > 0 ? (
                        Object.entries(groupedTasks).map(([groupName, groupTasks]) => (
                            <div key={groupName}>
                                {groupBy !== 'none' && (
                                    <div className="flex items-center justify-between mb-3">
                                        <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                                            {groupName}
                                        </h3>
                                        <Badge variant="default" size="sm">
                                            {groupTasks.length}
                                        </Badge>
                                    </div>
                                )}

                                <div className="space-y-2">
                                    {groupTasks.map((task: any) => (
                                        <Card
                                            key={task._id}
                                            padding="md"
                                            className="hover:shadow-md transition-shadow cursor-pointer"
                                        >
                                            <div className="flex items-start gap-3">
                                                {view === 'tasks' && !isReviewStatus(task.status) && (
                                                <input
                                                    type="checkbox"
                                                    checked={selectedTasks.includes(task._id)}
                                                    onChange={(e) => {
                                                        e.stopPropagation();
                                                        toggleTaskSelection(task._id);
                                                    }}
                                                    className="mt-1 w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                                                />
                                                )}


                                                {/* Task Content */}
                                                <div className="flex-1" onClick={() => setSelectedTaskId(task._id)}>
                                                    <div className="flex items-center flex-wrap gap-2 mb-2">
                                                        <h3 className="text-base font-semibold text-gray-900">{task.title}</h3>
                                                        <Badge variant={getPriorityColor(task.priority)} size="sm">
                                                            {task.priority}
                                                        </Badge>
                                                        <Badge variant={getStatusColor(task.status)} size="sm">
                                                            {task.status.replace('_', ' ')}
                                                        </Badge>
                                                        {task.dueDate && (
                                                            <DeadlineBadge
                                                                dueDate={task.dueDate}
                                                                status={task.status}
                                                                size="sm"
                                                                showIcon={true}
                                                            />
                                                        )}
                                                    </div>

                                                    {subtaskQueue && (
                                                        <ul className="mb-2 space-y-1 text-sm text-gray-700">
                                                            {task.subtasks?.map((subtask: any) => (
                                                                <li key={subtask._id}>
                                                                    {subtask.title}
                                                                    {subtask.dueDate && ` · Due ${new Date(subtask.dueDate).toLocaleDateString(undefined, { timeZone: 'UTC' })}`}
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    )}
                                                    {task.description && (
                                                        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{task.description}</p>
                                                    )}

                                                    <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                                                        <div className="flex items-center">
                                                            <User className="w-3 h-3 mr-1" />
                                                            {task.projectId?.name || 'No project'}
                                                        </div>
                                                        {task.dueDate && (
                                                            <div className="flex items-center">
                                                                <Calendar className="w-3 h-3 mr-1" />
                                                                {new Date(task.dueDate).toLocaleDateString()}
                                                            </div>
                                                        )}
                                                        {task.estimatedHours && (
                                                            <div className="flex items-center">
                                                                <span className="mr-1">⏱</span>
                                                                {task.estimatedHours}h estimated
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {view !== 'tasks' ? (
                                                    <Button size="sm" variant="secondary" onClick={() => setSelectedTaskId(task._id)}>
                                                        {subtaskQueue ? 'Open subtasks' : 'Open review'}
                                                    </Button>
                                                ) : (
                                                <div className="flex items-center gap-2 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                                                    <select
                                                        value={task.status}
                                                        disabled={reviewQueue || isReviewStatus(task.status)}
                                                        onChange={(e) => {
                                                            updateStatusMutation.mutate({
                                                                taskId: task._id,
                                                                status: e.target.value,
                                                            });
                                                        }}
                                                        className="px-2 py-1 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                                    >
                                                        {taskStatuses.filter(([status]) => status === task.status || (!isReviewStatus(status) && status !== 'CANCELED'))
                                                            .map(([status, label]) => <option key={status} value={status}
                                                        disabled={status === 'IN_PROGRESS' && !task.assigneeId && task.status !== status}>
                                                        {status === 'IN_PROGRESS' && !task.assigneeId && task.status !== status ? 'In Progress (owner required)' : label}
                                                    </option>)}
                                                    </select>

                                                    {/* Delete Button */}
                                                    <button
                                                        onClick={() => {
                                                            setConfirmDialog({
                                                                isOpen: true,
                                                                title: 'Delete Task',
                                                                message: `Delete task "${task.title}"?`,
                                                                onConfirm: () => deleteTaskMutation.mutate(task._id),
                                                                variant: 'danger',
                                                            });
                                                        }}
                                                        disabled={deleteTaskMutation.isPending}
                                                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                                                        title="Delete task"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                                )}
                                            </div>
                                        </Card>
                                    ))}
                                </div>
                            </div>
                        ))
                    ) : (
                        <Card padding="lg">
                            <div className="text-center py-8">
                                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                    <Search className="w-8 h-8 text-gray-400" />
                                </div>
                                <p className="text-sm font-medium text-gray-900 mb-1">{subtaskQueue ? 'No open subtasks assigned to you' : 'No tasks found'}</p>
                                <p className="text-xs text-gray-500">
                                    {searchQuery || statusFilter !== 'ALL' || priorityFilter !== 'ALL'
                                        ? 'Try adjusting your filters or search criteria'
                                        : 'Create your first task to get started'}
                                </p>
                            </div>
                        </Card>
                    )}
                </div>

                <TaskPagination page={pagination} onPage={changePage} />

                {/* Create Task Modal */}
                <CreateTaskModal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} />

                {/* Task Detail Modal */}
                {selectedTaskId && (
                    <TaskDetailModal
                        isOpen={!!selectedTaskId}
                        onClose={() => setSelectedTaskId(null)}
                        taskId={selectedTaskId}
                    />
                )}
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
