import type React from 'react';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router';
import { getDocDetail, deleteDoc } from '@/api';
import { useApp } from '@/contexts/useApp';
import { useModal } from '@/contexts/useModal';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Loading } from '@/components/Loading';
import { MarkdownContent } from '@/components/MarkdownContent';
import { formatDate } from '@/utils/date';
import { docEditPath, pagePaths } from '@/routes';
import type { DocInfo } from '@/types';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

export const DocDetail: React.FC<{ id: string }> = ({ id }) => {
    const navigate = useNavigate();
    const { user } = useApp();
    const { showAlert } = useModal();

    const [doc, setDoc] = useState<DocInfo | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);

    useDocumentTitle(doc?.title);

    useEffect(() => {
        const fetchDoc = async () => {
            try {
                setLoading(true);
                const response = await getDocDetail(id);
                setDoc(response.data.data);
            } catch (err) {
                setError(err instanceof Error ? err.message : '加载失败');
            } finally {
                setLoading(false);
            }
        };

        fetchDoc();
    }, [id]);

    const handleDelete = useCallback(async () => {
        try {
            setDeleting(true);
            await deleteDoc(id);
            navigate(pagePaths.home);
        } catch {
            showAlert('删除失败');
        } finally {
            setDeleting(false);
        }
    }, [id, navigate, showAlert]);

    if (loading) {
        return <Loading fullPage text="加载中…" />;
    }

    if (error || !doc) {
        return (
            <div className="w-full py-20 text-center">
                <p className="text-base text-foreground">{error || '文章不存在'}</p>
                <Link
                    to={pagePaths.home}
                    className="mt-5 inline-block text-sm text-primary underline decoration-primary/45 underline-offset-4 transition-colors duration-100 hover:decoration-primary"
                >
                    ← 返回文章
                </Link>
            </div>
        );
    }

    const isOwner = user?.username === doc.owner;

    return (
        <article className="w-full">
            {/* 书眉操作行 */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-foreground/12 pb-4 text-xs text-muted-foreground">
                <Link
                    to={pagePaths.home}
                    className="transition-colors duration-100 hover:text-foreground"
                >
                    ← 返回文章
                </Link>

                {isOwner && (
                    <div className="flex items-center gap-3">
                        <Link
                            to={docEditPath(id)}
                            className="transition-colors duration-100 hover:text-foreground"
                        >
                            编辑
                        </Link>
                        <span aria-hidden className="text-foreground/25">·</span>
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <button
                                    type="button"
                                    disabled={deleting}
                                    className="cursor-pointer text-destructive/85 transition-colors duration-100 hover:text-destructive disabled:opacity-45"
                                >
                                    {deleting ? '删除中…' : '删除'}
                                </button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>确定要删除这篇文章吗？</AlertDialogTitle>
                                    <AlertDialogDescription>
                                        此操作无法撤销，文章将被永久删除。
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>取消</AlertDialogCancel>
                                    <AlertDialogAction
                                        onClick={handleDelete}
                                        className="border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    >
                                        删除
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </div>
                )}
            </div>

            {/* 篇首标题区 */}
            <header className="pb-8 pt-9">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                    <time dateTime={doc.created_at} className="tabular-nums tracking-wide">
                        {formatDate(doc.created_at)}
                    </time>
                    <span aria-hidden>·</span>
                    <span>{doc.owner_nick_name || doc.owner}</span>
                    {!doc.is_public && (
                        <>
                            <span aria-hidden>·</span>
                            <span className="text-destructive">私密</span>
                        </>
                    )}
                </div>

                <h1 className="mt-3 break-words text-xl font-bold leading-snug text-foreground sm:text-2xl">
                    {doc.title}
                </h1>

                {doc.tags.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {doc.tags.map((tag) => (
                            <span key={tag}>#{tag}</span>
                        ))}
                    </div>
                )}

                <div aria-hidden className="mt-8 h-px w-12 bg-foreground/28" />
            </header>

            {doc.header_img && (
                <figure className="mb-9">
                    <img
                        src={doc.header_img}
                        alt={doc.title}
                        className="max-h-96 w-full object-cover"
                    />
                </figure>
            )}

            <MarkdownContent content={doc.content} />

            {/* 篇尾注记 */}
            <footer className="mt-16 flex items-center justify-between border-t border-foreground/12 pt-5 text-xs text-muted-foreground">
                <span aria-hidden className="tracking-[0.25em]">— 终 —</span>
                <Link
                    to={pagePaths.home}
                    className="transition-colors duration-100 hover:text-foreground"
                >
                    ← 返回文章
                </Link>
            </footer>
        </article>
    );
};

export default DocDetail;
