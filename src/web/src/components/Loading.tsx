import type React from 'react';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';

interface LoadingProps {
    size?: 'small' | 'normal';
    text?: string;
    fullPage?: boolean;
}

export const Loading: React.FC<LoadingProps> = ({
    size = 'normal',
    text,
    fullPage = false,
}) => {
    const content = (
        <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <p className={cn('tracking-[0.12em]', size === 'small' ? 'text-xs' : 'text-sm')}>
                {text || '加载中…'}
            </p>
        </div>
    );

    if (fullPage) {
        return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
                {content}
            </div>
        );
    }

    return content;
};

export const SkeletonListItem: React.FC = () => {
    return (
        <li className="border-b border-foreground/12 py-6">
            <div className="flex items-start justify-between gap-6">
                <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex items-center gap-2.5">
                        <Skeleton className="h-3.5 w-20" />
                        <Skeleton className="h-3.5 w-14" />
                    </div>
                    <Skeleton className="h-5 w-4/5" />
                    <div className="flex gap-3 pt-0.5">
                        <Skeleton className="h-3 w-12" />
                        <Skeleton className="h-3 w-14" />
                    </div>
                </div>
                <Skeleton className="mt-1 aspect-[4/3] w-24 shrink-0 sm:w-28" />
            </div>
        </li>
    );
};

export default Loading;
