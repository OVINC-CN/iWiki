import { Routes, Route, Navigate, useLocation, useSearchParams } from 'react-router';
import { useApp } from '@/contexts/useApp';
import { Layout } from '@/components/Layout';
import { Loading } from '@/components/Loading';
import { DocsList } from '@/pages/DocsList';
import { DocDetail } from '@/pages/DocDetail';
import { DocEditor } from '@/pages/DocEditor';
import { Button } from '@/components/ui/button';
import { Forbidden } from '@/pages/Forbidden';
import { NotFound } from '@/pages/NotFound';
import { Login } from '@/pages/Login';
import { LoginCallback } from '@/pages/LoginCallback';
import { pagePaths } from '@/routes';

function DocsRedirect() {
    const location = useLocation();
    return <Navigate to={{ pathname: pagePaths.home, search: location.search, hash: location.hash }} replace />;
}

function DocRoute({ edit = false }: { edit?: boolean }) {
    const [searchParams] = useSearchParams();
    const id = searchParams.get('id');

    if (!id) {
        return <Navigate to={pagePaths.home} replace />;
    }

    return edit ? <DocEditor key={id} id={id} /> : <DocDetail key={id} id={id} />;
}

function ProtectedLayout() {
    const { loading, user, error, login, refreshUser } = useApp();

    if (loading) {
        return <Loading fullPage text="加载中..." />;
    }

    if (!user) {
        return (
            <div className="m-auto flex min-h-screen w-full items-center justify-center p-6">
                <div className="flex w-full max-w-xs flex-col items-center gap-6 text-center">
                    <img src="/logo.webp?v=202606282208" alt="iWiki" className="h-7" />
                    <div aria-hidden className="h-px w-10 bg-foreground/25" />
                    <p role="alert" className="text-sm leading-relaxed text-muted-foreground">
                        {error || '请先登录后访问'}
                    </p>
                    <div className="flex w-full items-center justify-center gap-3">
                        <Button onClick={login} className="flex-1">重新登录</Button>
                        <Button variant="outline" onClick={() => refreshUser()} className="flex-1">重试</Button>
                    </div>
                </div>
            </div>
        );
    }

    return <Layout />;
}

function App() {
    return (
        <Routes>
            <Route path={pagePaths.login} element={<Login />} />
            <Route path={pagePaths.loginCallback} element={<LoginCallback />} />
            <Route path={pagePaths.forbidden} element={<Forbidden />} />
            <Route element={<ProtectedLayout />}>
                <Route path={pagePaths.home} element={<DocsList />} />
                <Route path={pagePaths.docs} element={<DocsRedirect />} />
                <Route path={pagePaths.docNew} element={<DocEditor />} />
                <Route path={pagePaths.docDetail} element={<DocRoute />} />
                <Route path={pagePaths.docEdit} element={<DocRoute edit />} />
                <Route path="*" element={<NotFound />} />
            </Route>
        </Routes>
    );
}

export default App;
