import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import { showToast } from '../../lib/toast';
import Button from '../ui/Button';

type ReviewAction = 'submit' | 'approve' | 'request-changes' | 'reopen';
export type ReviewPermissions = {
    canManage: boolean;
    canSubmit: boolean;
    canDecide: boolean;
    canReopen: boolean;
};

export default function TaskReviewPanel({ taskId, reviewer, defaultReviewer, permissions, blocked, unfinishedSubtasks = 0, hasFeedback }: {
    taskId: string;
    reviewer?: string;
    defaultReviewer?: boolean;
    permissions?: ReviewPermissions;
    blocked?: boolean;
    unfinishedSubtasks?: number;
    hasFeedback?: boolean;
}) {
    const [feedbackAction, setFeedbackAction] = useState<'request-changes' | 'reopen'>();
    const [reason, setReason] = useState('');
    const queryClient = useQueryClient();
    const mutation = useMutation({
        mutationFn: (action: ReviewAction) => api.post(`/tasks/${taskId}/review`, { action, reason }),
        onSuccess: () => {
            for (const key of ['task', 'taskActivity', 'taskComments', 'projectTasks', 'myTasks', 'myActiveTasks', 'myReviews', 'kanbanBoard', 'projectStats', 'taskWorkflowReport', 'notifications']) {
                queryClient.invalidateQueries({ queryKey: [key] });
            }
            setFeedbackAction(undefined);
            setReason('');
            showToast.success('Review updated');
        },
        onError: (error: any) => {
            if (error.response?.status === 409) queryClient.invalidateQueries({ queryKey: ['task', taskId] });
            showToast.error(error.response?.data?.error || 'Could not update review');
        },
    });

    return (
        <section className="space-y-2 rounded-lg border border-gray-200 p-3" aria-label="Task review">
            <h3 className="text-sm font-semibold text-gray-900">Review</h3>
            <p className="text-sm text-gray-600">
                {reviewer ? `Reviewer: ${reviewer}` : defaultReviewer ? 'Uses the project’s default reviewer' : 'Reviewer pending'}
            </p>
            {!feedbackAction && (
                <div className="flex flex-wrap gap-2">
                    {permissions?.canSubmit && (
                        <Button size="sm" disabled={mutation.isPending || unfinishedSubtasks > 0} onClick={() => mutation.mutate('submit')}>
                            {hasFeedback ? 'Resubmit for review' : 'Submit for review'}
                        </Button>
                    )}
                    {permissions?.canDecide && (
                        <>
                            <Button size="sm" disabled={mutation.isPending || blocked || unfinishedSubtasks > 0} onClick={() => mutation.mutate('approve')}>Approve</Button>
                            <Button size="sm" variant="secondary" disabled={mutation.isPending}
                                onClick={() => setFeedbackAction('request-changes')}>Request changes</Button>
                        </>
                    )}
                    {permissions?.canReopen && (
                        <Button size="sm" variant="secondary" disabled={mutation.isPending}
                            onClick={() => setFeedbackAction('reopen')}>Reopen task</Button>
                    )}
                </div>
            )}
            {permissions?.canDecide && blocked && (
                <p className="text-xs text-gray-600">Complete the task’s dependencies before approving.</p>
            )}
            {(permissions?.canSubmit || permissions?.canDecide) && unfinishedSubtasks > 0 && (
                <p className="text-xs text-gray-600">
                    {unfinishedSubtasks === 1 ? '1 required subtask is open.' : `${unfinishedSubtasks} required subtasks are open.`}
                </p>
            )}
            {feedbackAction && (
                <div className="space-y-2">
                    <label className="block text-sm text-gray-700">
                        {feedbackAction === 'reopen' ? 'Reason for reopening' : 'Changes needed'}
                        <textarea value={reason} onChange={(event) => setReason(event.target.value)}
                            maxLength={2000} rows={3} required className="mt-1 w-full rounded-lg border border-gray-300 p-2" />
                    </label>
                    <div className="flex gap-2">
                        <Button size="sm" disabled={!reason.trim() || mutation.isPending}
                            onClick={() => mutation.mutate(feedbackAction)}>
                            {feedbackAction === 'reopen' ? 'Confirm reopen' : 'Send back to owner'}
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => { setFeedbackAction(undefined); setReason(''); }}>
                            Cancel
                        </Button>
                    </div>
                </div>
            )}
        </section>
    );
}
