import type React from 'react';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router';
import { getDocDetail, deleteDoc } from '@/api';
import { useApp } from '@/contexts/useApp';
import { useModal } from '@/contexts/useModal';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { DocArticle } from '@/components/DocArticle';
import { Loading } from '@/components/Loading';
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

    const topBar = (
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
    );

    const footer = (
        <footer className="mt-16 flex items-center justify-between border-t border-foreground/12 pt-5 text-xs text-muted-foreground">
            <span aria-hidden className="tracking-[0.25em]">— 终 —</span>
            <Link
                to={pagePaths.home}
                className="transition-colors duration-100 hover:text-foreground"
            >
                ← 返回文章
            </Link>
        </footer>
    );

    return <DocArticle doc={doc} topBar={topBar} footer={footer} />;
};

export default DocDetail;
