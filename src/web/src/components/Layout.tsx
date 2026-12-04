import type React from 'react';
import { Outlet } from 'react-router';
import Header from './Header';

export const Layout: React.FC = () => {
    return (
        <div className="mx-auto flex min-h-screen w-full max-w-[1200px] flex-col px-5 sm:px-8">
            <Header />
            <main className="flex-1 py-4 sm:py-5">
                <Outlet />
            </main>
        </div>
    );
};

export default Layout;
