import type React from 'react';
import { Link } from 'react-router';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { pagePaths } from '@/routes';
import { Button } from '@/components/ui/button';

export const NotFound: React.FC = () => {
    useDocumentTitle('页面不存在');

    return (
        <div className="flex min-h-[calc(100vh-10rem)] items-center justify-center py-12">
            <div className="w-full max-w-sm space-y-6 text-center">
                <p className="text-5xl font-bold tabular-nums tracking-tight text-foreground">404</p>
                <div aria-hidden className="mx-auto h-px w-10 bg-foreground/25" />
                <div className="space-y-2">
                    <h1 className="text-lg font-semibold text-foreground">页面不存在</h1>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                        您访问的页面不存在或已被移除。
                    </p>
                </div>
                <div className="pt-2">
                    <Button asChild variant="outline">
                        <Link to={pagePaths.home}>返回文章</Link>
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default NotFound;
