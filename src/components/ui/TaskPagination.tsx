import Button from './Button';

export interface TaskPageInfo {
    currentPage: number;
    totalPages: number;
    totalCount: number;
}

export default function TaskPagination({ page, onPage }: {
    page?: TaskPageInfo;
    onPage: (page: number) => void;
}) {
    if (!page || page.totalPages < 2) return null;
    return (
        <nav aria-label="Task pages" className="flex items-center justify-between gap-3 py-3">
            <Button variant="secondary" size="sm" disabled={page.currentPage <= 1}
                onClick={() => onPage(page.currentPage - 1)}>Previous</Button>
            <span className="text-sm text-gray-600">Page {page.currentPage} of {page.totalPages}</span>
            <Button variant="secondary" size="sm" disabled={page.currentPage >= page.totalPages}
                onClick={() => onPage(page.currentPage + 1)}>Next</Button>
        </nav>
    );
}
