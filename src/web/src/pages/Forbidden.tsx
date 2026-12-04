import type React from 'react';
import { Link } from 'react-router';
import { useApp } from '@/contexts/useApp';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { pagePaths } from '@/routes';
import { Button } from '@/components/ui/button';

export const Forbidden: React.FC = () => {
    const { login } = useApp();

    useDocumentTitle('访问被拒绝');

    return (
        <div className="flex min-h-screen items-center justify-center px-6 py-12">
            <div className="w-full max-w-sm space-y-6 text-center">
                <p className="text-5xl font-bold tabular-nums tracking-tight text-foreground">403</p>
                <div aria-hidden className="mx-auto h-px w-10 bg-foreground/25" />
                <div className="space-y-2">
                    <h1 className="text-lg font-semibold text-foreground">访问被拒绝</h1>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                        您没有权限访问此页面。
                    </p>
                </div>
                <div className="flex items-center justify-center gap-4 pt-2">
                    <Button asChild variant="outline">
                        <Link to={pagePaths.home}>返回文章</Link>
                    </Button>
                    <Button onClick={login}>登录</Button>
                </div>
            </div>
        </div>
    );
};

export default Forbidden;
