import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import TaskDetailModal from '../../../components/modals/TaskDetailModal';

export default function TaskLinkPage() {
    const { taskId } = useParams();
    const [params] = useSearchParams();
    const navigate = useNavigate();
    if (!taskId) return null;

    return <TaskDetailModal taskId={taskId} isOpen initialCommentId={params.get('comment') || undefined}
        onClose={() => navigate('/notifications', { replace: true })} />;
}
