import { useEffect, useState } from 'react';
import ListCover, { ListsNav } from '../components/ListCover';
import Skeleton from '../components/ui/Skeleton';
import InlineNotice from '../components/ui/InlineNotice';
import EmptyState from '../components/ui/EmptyState';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import MoviePagination from '../components/MoviePagination';
import { getPublicLists } from '../services/lists';

export default function PublicListsPage() {
    const location = useLocation();
    const [params, setParams] = useSearchParams();
    const requestedPage = Number(params.get('page'));
    const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        getPublicLists(page, { signal: controller.signal }).then((response) => {
            if (!controller.signal.aborted) setResult({ page, attempt, response });
        }).catch((error) => {
            if (!controller.signal.aborted) setResult({ page, attempt, error });
        });
        return () => controller.abort();
    }, [page, attempt]);

    const current = result?.page === page && result.attempt === attempt ? result : null;
    const response = current?.response;

    if (current?.error?.response?.status === 401) {
        return <Navigate to="/login" replace state={{ from: location }} />;
    }

    if (response && page > response.meta.last_page) {
        return <Navigate to={{ search: `?page=${response.meta.last_page}` }} replace />;
    }

    return (
        <main className="container py-4 py-md-5 text-start">
            <h1 className="h2 mb-4">Lists</h1>

            <ListsNav />
            {!current && <Skeleton label="Loading public lists…" count={3} />}
            {current?.error && (
                <InlineNotice tone="danger" role="alert">
                    <p>Could not load public lists. Please try again.</p>
                    <button type="button" className="btn btn-outline-danger" onClick={() => setAttempt(attempt + 1)}>
                        Try again
                    </button>
                </InlineNotice>
            )}
            {response?.data.length === 0 && (
                <EmptyState
                    heading="No public lists yet"
                    description="Lists that people make public show up here. Make one of yours public to start."
                    action={<Link to="/my-lists" className="btn btn-primary">Go to your lists</Link>}
                />
            )}

            {response && (
                <>
                    <div className="row g-3">
                        {response.data.map((list) => (
                            <div className="col-12 col-sm-6 col-lg-4" key={list.id}>
                                <ListCover list={list} showAuthor />
                            </div>
                        ))}
                    </div>
                    {response.meta.last_page > 1 && (
                        <MoviePagination
                            page={response.meta.current_page}
                            totalPages={response.meta.last_page}
                            onPageChange={(nextPage) => setParams({ page: nextPage })}
                            label="Public lists pagination"
                        />
                    )}
                </>
            )}
        </main>
    );
}
