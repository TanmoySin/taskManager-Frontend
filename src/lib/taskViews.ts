export const taskStatuses = [
    ['BACKLOG', 'Backlog'], ['TODO', 'To Do'], ['IN_PROGRESS', 'In Progress'],
    ['BLOCKED', 'Blocked'], ['REVIEW', 'Review'], ['DONE', 'Done'], ['CANCELED', 'Canceled'],
] as const;

export const dueDateOptions = [
    ['ALL', 'Any due date'], ['overdue', 'Overdue'], ['today', 'Due today'],
    ['week', 'Due in the next 7 days'], ['none', 'No due date'],
] as const;

export function dueDateParams(value: string) {
    const today = new Date();
    // Date-only task fields are stored at midnight UTC.
    const start = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + (value === 'week' ? 7 : 1));
    if (value === 'none') return { due: value };
    if (value === 'overdue') return { due: value, dueBefore: start.toISOString() };
    if (value === 'today' || value === 'week') {
        return { dueFrom: start.toISOString(), dueBefore: end.toISOString() };
    }
    return {};
}

export function isReviewStatus(status: string) {
    return status === 'REVIEW' || status === 'DONE';
}
