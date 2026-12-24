import type React from 'react';
import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { useDocs, useBoundTags } from '@/hooks/useDocs';
import { useApp } from '@/contexts/useApp';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { DocListItem } from '@/components/DocListItem';
import { DocDetailModal } from '@/components/DocDetailModal';
import { SkeletonListItem } from '@/components/Loading';
import { cn } from '@/lib/utils';
import type { DocList } from '@/types';
import type { DocModalOrigin } from '@/utils/modalTransition';

const PAGE_SIZE = 12;
const TAG_PREFIX = 'tag:';

export const DocsList: React.FC = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const { features } = useApp();
    const sentinelRef = useRef<HTMLDivElement>(null);

    useDocumentTitle('文章');

    const [inputValue, setInputValue] = useState('');
    const [showDropdown, setShowDropdown] = useState(false);

    const [tokens, setTokens] = useState<string[]>(() => {
        const q = searchParams.get('q');
        if (q) {
            return q.split(',').filter(Boolean);
        }
        // 读取独立的标签和关键词参数
        const oldKeywords = searchParams.get('keywords')?.split(',').filter(Boolean) || [];
        const oldTags = searchParams.get('tags')?.split(',').filter(Boolean).map((t) => `${TAG_PREFIX}${t}`) || [];
        return [...oldKeywords, ...oldTags];
    });

    const parsedTokens = useMemo(() => {
        const tags: string[] = [];
        const keywords: string[] = [];
        for (const token of tokens) {
            if (token.startsWith(TAG_PREFIX)) {
                tags.push(token.slice(TAG_PREFIX.length));
            } else {
                keywords.push(token);
            }
        }
        return { tags, keywords };
    }, [tokens]);

    const processedKeywords = useMemo(() => {
        if (parsedTokens.keywords.length === 0) {
            return undefined;
        }
        return parsedTokens.keywords.join(',');
    }, [parsedTokens.keywords]);

    const { docs, loading, loadingMore, hasMore, error, loadMore, removeDoc } = useDocs({
        size: PAGE_SIZE,
        tags: parsedTokens.tags,
        keywords: processedKeywords,
    });

    const [activeModal, setActiveModal] = useState<{
        doc: DocList;
        origin: DocModalOrigin;
    } | null>(null);
    const [modalExpanded, setModalExpanded] = useState(false);

    const handleOpenDoc = useCallback((doc: DocList, origin: DocModalOrigin) => {
        setActiveModal({ doc, origin });
        setModalExpanded(true);
    }, []);

    const handleCloseStart = useCallback(() => {
        setModalExpanded(false);
    }, []);

    const handleCloseComplete = useCallback(() => {
        setActiveModal(null);
        setModalExpanded(false);
    }, []);

    const { tags: boundTags } = useBoundTags();

    useEffect(() => {
        const params = new URLSearchParams();
        if (tokens.length > 0) {
            params.set('q', tokens.join(','));
        }
        setSearchParams(params, { replace: true });
    }, [tokens, setSearchParams]);

    // 滚动接近列表底部时自动加载下一页
    useEffect(() => {
        const sentinel = sentinelRef.current;
        if (!sentinel || !hasMore || loading || loadingMore || error) {
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    loadMore();
                }
            },
            { rootMargin: '200px 0px' },
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasMore, loading, loadingMore, error, loadMore]);

    const handleSearch = useCallback((e: React.FormEvent) => {
        e.preventDefault();
    }, []);

    const addToken = useCallback((token: string) => {
        setTokens((prev) => (prev.includes(token) ? prev : [...prev, token]));
        setInputValue('');
    }, []);

    const removeToken = useCallback((token: string) => {
        setTokens((prev) => prev.filter((t) => t !== token));
    }, []);

    const toggleTagToken = useCallback((tagName: string) => {
        const token = `${TAG_PREFIX}${tagName}`;
        setTokens((prev) => (prev.includes(token) ? prev.filter((t) => t !== token) : [...prev, token]));
    }, []);

    const clearFilters = useCallback(() => {
        setTokens([]);
        setInputValue('');
        setShowDropdown(false);
    }, []);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            const newKeyword = inputValue.trim();
            if (newKeyword) {
                addToken(newKeyword);
                setShowDropdown(false);
            }
        } else if (e.key === 'Backspace' && !inputValue && tokens.length > 0) {
            setTokens((prev) => prev.slice(0, -1));
        } else if (e.key === 'Escape') {
            setShowDropdown(false);
        }
    };

    const filteredTags = useMemo(() => {
        const selectedTagNames = new Set(parsedTokens.tags);
        return boundTags.filter(
            (tag) =>
                !selectedTagNames.has(tag.name) &&
                tag.name.toLowerCase().includes(inputValue.toLowerCase()),
        );
    }, [boundTags, parsedTokens.tags, inputValue]);

    return (
        <>
            <div
                className={cn(
                    'w-full origin-top transition-transform ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
                    modalExpanded
                        ? 'scale-[0.988] duration-[380ms] motion-reduce:scale-100'
                        : 'duration-[280ms]',
                )}
            >
                {/* 划线检索与标签索引 */}
                {features?.doc_fuzzy_search && (
                    <section aria-label="文章检索" className="mb-6 space-y-3">
                        <form onSubmit={handleSearch}>
                            <div className="relative">
                                <div
                                    className="flex min-h-9 w-full cursor-text flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-foreground/22 bg-transparent py-1.5 pr-12 text-sm transition-colors duration-100 focus-within:border-foreground"
                                    onClick={() => document.getElementById('search-input')?.focus()}
                                >
                                    {tokens.map((token) => {
                                        const isTag = token.startsWith(TAG_PREFIX);
                                        const label = isTag ? `#${token.slice(TAG_PREFIX.length)}` : token;
                                        return (
                                            <span
                                                key={token}
                                                className="inline-flex items-center gap-1 border-b border-primary/45 text-sm text-primary"
                                            >
                                                <span>{label}</span>
                                                <button
                                                    type="button"
                                                    aria-label={`移除 ${label}`}
                                                    className="cursor-pointer text-muted-foreground transition-colors duration-100 hover:text-destructive"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        removeToken(token);
                                                    }}
                                                >
                                                    ×
                                                </button>
                                            </span>
                                        );
                                    })}
                                    <input
                                        id="search-input"
                                        type="text"
                                        className="min-w-[140px] flex-1 bg-transparent outline-none placeholder:text-muted-foreground/75"
                                        placeholder={tokens.length === 0 ? '检索篇名、正文或标签…' : ''}
                                        value={inputValue}
                                        onChange={(e) => setInputValue(e.target.value)}
                                        onKeyDown={handleKeyDown}
                                        onFocus={() => setShowDropdown(true)}
                                    />
                                </div>

                                {(tokens.length > 0 || inputValue) && (
                                    <button
                                        type="button"
                                        onClick={clearFilters}
                                        className="absolute right-0 top-1/2 -translate-y-1/2 cursor-pointer text-xs text-muted-foreground transition-colors duration-100 hover:text-foreground"
                                    >
                                        清除
                                    </button>
                                )}

                                {showDropdown && (inputValue.trim() || filteredTags.length > 0) && (
                                    <>
                                        <div className="fixed inset-0 z-10" onClick={() => setShowDropdown(false)} />
                                        <div className="paper-slip absolute left-0 right-0 top-full z-50 mt-2 max-h-60 overflow-auto py-1">
                                            {inputValue.trim() && (
                                                <button
                                                    type="button"
                                                    className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-sm text-foreground transition-colors duration-100 hover:bg-foreground/[0.05]"
                                                    onClick={() => {
                                                        addToken(inputValue.trim());
                                                        setShowDropdown(false);
                                                    }}
                                                >
                                                    <span>检索 “{inputValue.trim()}”</span>
                                                    <span className="text-xs text-muted-foreground">回车</span>
                                                </button>
                                            )}
                                            {filteredTags.map((tag) => (
                                                <button
                                                    key={tag.id}
                                                    type="button"
                                                    className="flex w-full cursor-pointer items-center gap-2 px-3.5 py-2 text-left text-sm text-foreground transition-colors duration-100 hover:bg-foreground/[0.05]"
                                                    onClick={() => {
                                                        addToken(`${TAG_PREFIX}${tag.name}`);
                                                        setShowDropdown(false);
                                                    }}
                                                >
                                                    <span className="text-muted-foreground">#</span>
                                                    <span>{tag.name}</span>
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                        </form>

                        {boundTags.length > 0 && (
                            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs">
                                <span className="text-muted-foreground/75">索引</span>
                                {boundTags.slice(0, 12).map((tag) => {
                                    const selected = parsedTokens.tags.includes(tag.name);
                                    return (
                                        <button
                                            key={tag.id}
                                            type="button"
                                            onClick={() => toggleTagToken(tag.name)}
                                            className={cn(
                                                'cursor-pointer transition-colors duration-100',
                                                selected
                                                    ? 'font-semibold text-primary underline decoration-primary/45 underline-offset-4'
                                                    : 'text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            #{tag.name}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                )}

                {/* 双栏报刊式文章目录 */}
                {loading ? (
                    <ol className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-16">
                        {Array(6)
                            .fill(0)
                            .map((_, i) => (
                                // eslint-disable-next-line react/no-array-index-key
                                <SkeletonListItem key={i} />
                            ))}
                    </ol>
                ) : docs.length > 0 ? (
                    <>
                        <ol className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-16">
                            {docs.map((doc) => (
                                <DocListItem
                                    key={doc.id}
                                    doc={doc}
                                    onOpen={handleOpenDoc}
                                    hiddenForModal={modalExpanded && activeModal?.doc.id === doc.id}
                                />
                            ))}
                        </ol>

                        {/* 自动加载观察哨兵与状态 */}
                        <div ref={sentinelRef} className="pt-8 text-center text-xs text-muted-foreground">
                            {loadingMore ? (
                                <span className="tracking-[0.12em]">加载中…</span>
                            ) : error && hasMore ? (
                                <button
                                    type="button"
                                    onClick={loadMore}
                                    className="cursor-pointer underline decoration-foreground/30 underline-offset-4 transition-colors duration-100 hover:text-foreground"
                                >
                                    加载失败，点击重试
                                </button>
                            ) : null}
                        </div>
                    </>
                ) : (
                    <div className="py-20 text-center">
                        <p className="text-base text-foreground">暂无文章</p>
                        <p className="mt-2 text-sm text-muted-foreground">没有找到符合条件的文章</p>
                        {tokens.length > 0 && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="mt-5 cursor-pointer text-sm text-primary underline decoration-primary/45 underline-offset-4 transition-colors duration-100 hover:decoration-primary"
                            >
                                清除筛选
                            </button>
                        )}
                    </div>
                )}
            </div>

            {activeModal && (
                <DocDetailModal
                    key={activeModal.doc.id}
                    doc={activeModal.doc}
                    origin={activeModal.origin}
                    onCloseStart={handleCloseStart}
                    onCloseComplete={handleCloseComplete}
                    onDeleted={removeDoc}
                />
            )}
        </>
    );
};

export default DocsList;
