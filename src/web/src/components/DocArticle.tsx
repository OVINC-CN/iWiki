import type React from 'react';
import { motion } from 'framer-motion';
import { MarkdownContent } from '@/components/MarkdownContent';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { formatDate } from '@/utils/date';
import type { DocInfo, DocList } from '@/types';

interface DocArticleProps {
    doc: DocInfo | null;
    preview?: DocList | null;
    contentLoading?: boolean;
    error?: string | null;
    onRetry?: () => void;
    titleRef?: React.RefObject<HTMLHeadingElement | null>;
    topBar?: React.ReactNode;
    footer?: React.ReactNode;
    headerClassName?: string;
    animateContent?: boolean;
}

function ArticleContentSkeleton() {
    return (
        <div aria-label="正文加载中" className="space-y-4 py-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
            <div className="pt-3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-10/12" />
            <Skeleton className="h-4 w-3/4" />
        </div>
    );
}

export const DocArticle: React.FC<DocArticleProps> = ({
    doc,
    preview,
    contentLoading = false,
    error = null,
    onRetry,
    titleRef,
    topBar,
    footer,
    headerClassName,
    animateContent = false,
}) => {
    const meta = doc ?? preview;
    if (!meta) {
        return null;
    }

    const author = meta.owner_nick_name || meta.owner;

    return (
        <article className="w-full">
            {topBar}

            {/* 篇首标题区 */}
            <header className={cn('pb-8 pt-9', headerClassName)}>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                    <time dateTime={meta.created_at} className="tabular-nums tracking-wide">
                        {formatDate(meta.created_at)}
                    </time>
                    <span aria-hidden>·</span>
                    <span>{author}</span>
                    {!meta.is_public && (
                        <>
                            <span aria-hidden>·</span>
                            <span className="text-destructive">私密</span>
                        </>
                    )}
                </div>

                <h1
                    ref={titleRef}
                    className="mt-3 break-words text-xl font-bold leading-snug text-foreground sm:text-2xl"
                >
                    {meta.title}
                </h1>

                {meta.tags.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {meta.tags.map((tag) => (
                            <span key={tag}>#{tag}</span>
                        ))}
                    </div>
                )}

                <div aria-hidden className="mt-8 h-px w-12 bg-foreground/28" />
            </header>

            {meta.header_img && (
                <figure className="mb-9">
                    <img
                        src={meta.header_img}
                        alt={meta.title}
                        className="max-h-96 w-full object-cover"
                    />
                </figure>
            )}

            {doc ? (
                animateContent ? (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                    >
                        <MarkdownContent content={doc.content} />
                    </motion.div>
                ) : (
                    <MarkdownContent content={doc.content} />
                )
            ) : contentLoading ? (
                <ArticleContentSkeleton />
            ) : error ? (
                <div className="py-12 text-center">
                    <p className="text-sm text-foreground">{error}</p>
                    {onRetry && (
                        <button
                            type="button"
                            onClick={onRetry}
                            className="mt-4 cursor-pointer text-xs text-primary underline decoration-primary/45 underline-offset-4 transition-colors duration-100 hover:decoration-primary"
                        >
                            重新加载
                        </button>
                    )}
                </div>
            ) : null}

            {footer}
        </article>
    );
};

export default DocArticle;
