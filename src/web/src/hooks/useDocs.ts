import { useState, useEffect, useCallback, useRef } from 'react';
import { getDocs, getBoundTags } from '@/api';
import type { DocList, TagInfo } from '@/types';

interface UseDocsParams {
    size?: number;
    tags?: string[];
    keywords?: string;
}

export const useDocs = ({ size = 12, tags, keywords }: UseDocsParams = {}) => {
    const [docs, setDocs] = useState<DocList[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [exhausted, setExhausted] = useState(false);

    const pageRef = useRef(1);
    const inFlightRef = useRef(false);
    const requestSeqRef = useRef(0);

    const tagsKey = JSON.stringify(tags ?? []);

    const loadPage = useCallback(async (targetPage: number, reset: boolean) => {
        if (!reset && inFlightRef.current) {
            return;
        }

        requestSeqRef.current += 1;
        const seq = requestSeqRef.current;
        inFlightRef.current = true;
        setError(null);
        if (reset) {
            setLoading(true);
            setLoadingMore(false);
            setExhausted(false);
        } else {
            setLoadingMore(true);
        }

        try {
            const parsedTags: string[] = JSON.parse(tagsKey);
            const response = await getDocs({
                page: targetPage,
                size,
                tags: parsedTags.length > 0 ? parsedTags : undefined,
                keywords: keywords?.split(',').filter(Boolean),
            });

            if (seq !== requestSeqRef.current) {
                return;
            }

            const { results, total: nextTotal } = response.data.data;
            pageRef.current = targetPage;
            setTotal(nextTotal);
            setExhausted(results.length < size);
            setDocs((prev) => {
                if (reset) {
                    return results;
                }
                const existing = new Set(prev.map((item) => item.id));
                const next = results.filter((item) => !existing.has(item.id));
                return next.length > 0 ? [...prev, ...next] : prev;
            });
        } catch (err) {
            if (seq !== requestSeqRef.current) {
                return;
            }
            setError(err instanceof Error ? err.message : 'Failed to fetch documents');
        } finally {
            if (seq === requestSeqRef.current) {
                inFlightRef.current = false;
                setLoading(false);
                setLoadingMore(false);
            }
        }
    }, [size, tagsKey, keywords]);

    useEffect(() => {
        pageRef.current = 1;
        loadPage(1, true);
    }, [loadPage]);

    const hasMore = !exhausted && docs.length < total;

    const loadMore = useCallback(() => {
        if (hasMore && !inFlightRef.current) {
            loadPage(pageRef.current + 1, false);
        }
    }, [hasMore, loadPage]);

    const removeDoc = useCallback((id: string) => {
        setDocs((prev) => {
            const next = prev.filter((item) => item.id !== id);
            if (next.length !== prev.length) {
                setTotal((count) => Math.max(0, count - 1));
            }
            return next;
        });
    }, []);

    return { docs, total, loading, loadingMore, hasMore, error, loadMore, removeDoc };
};

export const useBoundTags = () => {
    const [tags, setTags] = useState<TagInfo[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchTags = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const response = await getBoundTags();
            setTags(response.data.data || []);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to fetch tags');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchTags();
    }, [fetchTags]);

    return { tags, loading, error, refetch: fetchTags };
};
