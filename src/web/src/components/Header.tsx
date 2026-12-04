import type React from 'react';
import { Link, useLocation } from 'react-router';
import { ChevronDown, LogOut } from 'lucide-react';
import { useApp } from '@/contexts/useApp';
import { pagePaths } from '@/routes';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export const Header: React.FC = () => {
    const { user, isLoggedIn, hasPermission, signOut, login } = useApp();
    const location = useLocation();

    const canCreateDoc = hasPermission('create_doc');
    const isNewDocActive = location.pathname === pagePaths.docNew;
    const displayName = user?.nick_name || user?.username;

    return (
        <header className="py-3">
            <div className="flex items-center justify-between gap-4">
                <Link to={pagePaths.home} className="inline-flex items-center">
                    <img src="/logo.webp?v=202606282208" alt="iWiki" className="h-5" />
                </Link>

                <div className="flex items-center gap-6 text-sm">
                    {canCreateDoc && (
                        <Link
                            to={pagePaths.docNew}
                            className={cn(
                                'transition-colors duration-100',
                                isNewDocActive
                                    ? 'font-semibold text-foreground underline decoration-foreground/45 underline-offset-4'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            写文章
                        </Link>
                    )}

                    {canCreateDoc && isLoggedIn && (
                        <span aria-hidden className="h-3.5 w-px bg-foreground/20" />
                    )}

                    {isLoggedIn ? (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <button
                                    type="button"
                                    className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-foreground transition-colors duration-100 outline-none hover:text-primary"
                                >
                                    <span className="max-w-40 truncate">{displayName}</span>
                                    <ChevronDown aria-hidden className="h-3.5 w-3.5 text-muted-foreground" />
                                </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuLabel className="space-y-0.5 font-normal">
                                    <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
                                    {user?.nick_name && user.nick_name !== user.username && (
                                        <p className="truncate text-xs text-muted-foreground">{user.username}</p>
                                    )}
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem variant="destructive" onClick={signOut}>
                                    <LogOut aria-hidden className="h-4 w-4" />
                                    退出登录
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    ) : (
                        <button
                            type="button"
                            onClick={login}
                            className="cursor-pointer text-foreground underline decoration-foreground/35 underline-offset-4 transition-colors duration-100 hover:decoration-foreground"
                        >
                            登录
                        </button>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Header;
