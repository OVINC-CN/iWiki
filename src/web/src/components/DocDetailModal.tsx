import type React from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { ExternalLink, X } from 'lucide-react';
import { deleteDoc, getDocDetail } from '@/api';
import { DocArticle } from '@/components/DocArticle';
import { useApp } from '@/contexts/useApp';
import { useModal } from '@/contexts/useModal';
import { docDetailPath, docEditPath } from '@/routes';
import {
    computeModalCenterTransitionFrame,
    computeModalTransitionFrame,
    isRectVisibleInViewport,
    toRectBox,
    type DocModalOrigin,
} from '@/utils/modalTransition';
import type { DocInfo, DocList } from '@/types';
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

const IOS_EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';
const OPEN_DURATION_MS = 380;
const CLOSE_DURATION_MS = 280;
const QUICK_CLOSE_DURATION_MS = 160;
const FINAL_CLIP_PATH = 'inset(0px 0px 0px 0px round 10px)';

interface DocDetailModalProps {
    doc: DocList;
    origin: DocModalOrigin;
    onCloseStart: () => void;
    onCloseComplete: () => void;
    onDeleted: (id: string) => void;
}

function prefersReducedMotion(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function hasNestedModalOpen(): boolean {
    return Boolean(
        document.querySelector('[role="alertdialog"], [data-slot="dialog-overlay"]'),
    );
}

export const DocDetailModal: React.FC<DocDetailModalProps> = ({
    doc,
    origin,
    onCloseStart,
    onCloseComplete,
    onDeleted,
}) => {
    const { user } = useApp();
    const { showAlert } = useModal();

    const [detail, setDetail] = useState<DocInfo | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);

    const backdropRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const chromeRef = useRef<HTMLDivElement>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);

    const closingRef = useRef(false);
    const activeAnimationsRef = useRef<Animation[]>([]);
    const initialViewportRef = useRef({
        width: typeof window !== 'undefined' ? window.innerWidth : 0,
        height: typeof window !== 'undefined' ? window.innerHeight : 0,
    });

    const cancelActiveAnimations = useCallback(() => {
        for (const anim of activeAnimationsRef.current) {
            anim.cancel();
        }
        activeAnimationsRef.current = [];
    }, []);

    const fetchDetail = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await getDocDetail(doc.id);
            setDetail(response.data.data);
        } catch (err) {
            setError(err instanceof Error ? err.message : '加载失败');
        } finally {
            setLoading(false);
        }
    }, [doc.id]);

    useEffect(() => {
        let cancelled = false;
        setDetail(null);
        setLoading(true);
        setError(null);

        getDocDetail(doc.id)
            .then((response) => {
                if (!cancelled) {
                    setDetail(response.data.data);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(err instanceof Error ? err.message : '加载失败');
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [doc.id]);

    // 同步浏览器标签页标题，关闭或卸载时恢复。
    useEffect(() => {
        const previousTitle = document.title;
        document.title = `${detail?.title || doc.title} | iWiki`;
        return () => {
            document.title = previousTitle;
        };
    }, [detail?.title, doc.title]);

    // 打开期间锁定底层页面滚动并补偿滚动条宽度，避免列表横向位移。
    useEffect(() => {
        const body = document.body;
        const previousOverflow = body.style.overflow;
        const previousPaddingRight = body.style.paddingRight;
        const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

        body.style.overflow = 'hidden';
        if (scrollbarWidth > 0) {
            const computedPadding = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
            body.style.paddingRight = `${computedPadding + scrollbarWidth}px`;
        }

        return () => {
            body.style.overflow = previousOverflow;
            body.style.paddingRight = previousPaddingRight;
        };
    }, []);

    // 首帧绘制前基于标题锚点执行类 iOS 从点击位置放大的展开动画。
    useLayoutEffect(() => {
        const panel = panelRef.current;
        const backdrop = backdropRef.current;
        const chrome = chromeRef.current;
        const titleEl = titleRef.current;
        if (!panel || !backdrop) {
            return;
        }

        cancelActiveAnimations();
        const animations: Animation[] = [];

        if (prefersReducedMotion() || !titleEl) {
            animations.push(
                backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
                    duration: 180,
                    easing: 'ease-out',
                }),
                panel.animate([{ opacity: 0 }, { opacity: 1 }], {
                    duration: 180,
                    easing: 'ease-out',
                }),
            );
            activeAnimationsRef.current = animations;
            return () => cancelActiveAnimations();
        }

        const targetModalRect = toRectBox(panel.getBoundingClientRect());
        const targetTitleRect = titleEl.getBoundingClientRect();
        const targetTitleFontSize = parseFloat(window.getComputedStyle(titleEl).fontSize) || 24;

        const initialFrame = computeModalTransitionFrame({
            sourceItemRect: origin.snapshot.itemRect,
            sourceTitleRect: origin.snapshot.titleRect,
            targetModalRect,
            targetTitleOffset: {
                left: targetTitleRect.left - targetModalRect.left,
                top: targetTitleRect.top - targetModalRect.top,
            },
            sourceTitleFontSize: origin.snapshot.titleFontSize,
            targetTitleFontSize,
        });

        panel.style.transformOrigin = '0 0';
        panel.style.willChange = 'transform, clip-path, opacity';

        const panelAnim = panel.animate(
            [
                {
                    transform: `translate3d(${initialFrame.x}px, ${initialFrame.y}px, 0) scale(${initialFrame.scale})`,
                    clipPath: initialFrame.clipPath,
                    opacity: 1,
                },
                {
                    transform: 'translate3d(0px, 0px, 0) scale(1)',
                    clipPath: FINAL_CLIP_PATH,
                    opacity: 1,
                },
            ],
            {
                duration: OPEN_DURATION_MS,
                easing: IOS_EASING,
            },
        );
        animations.push(panelAnim);

        animations.push(
            backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
                duration: 320,
                easing: 'ease-out',
            }),
        );

        if (chrome) {
            animations.push(
                chrome.animate([{ opacity: 0 }, { opacity: 1 }], {
                    duration: 240,
                    delay: 80,
                    easing: 'ease-out',
                    fill: 'backwards',
                }),
            );
        }

        activeAnimationsRef.current = animations;
        panelAnim.finished
            .then(() => {
                panel.style.willChange = '';
                panel.style.transformOrigin = '';
                activeAnimationsRef.current = [];
            })
            .catch(() => {
                // 动画被中断或取消时忽略。
            });

        return () => cancelActiveAnimations();
    }, [cancelActiveAnimations, origin]);

    const runClose = useCallback(
        (mode: 'shrink' | 'fade') => {
            if (closingRef.current) {
                return;
            }
            closingRef.current = true;
            onCloseStart();

            const panel = panelRef.current;
            const backdrop = backdropRef.current;
            const chrome = chromeRef.current;
            const titleEl = titleRef.current;
            const scrollEl = scrollRef.current;

            if (!panel || !backdrop) {
                onCloseComplete();
                return;
            }

            cancelActiveAnimations();
            const reduced = prefersReducedMotion();
            const viewportChanged =
                window.innerWidth !== initialViewportRef.current.width ||
                window.innerHeight !== initialViewportRef.current.height;
            const latestOrigin = viewportChanged
                ? (origin.getCurrentSnapshot() ?? origin.snapshot)
                : origin.snapshot;
            const canShrinkToOrigin =
                mode === 'shrink' &&
                !reduced &&
                Boolean(titleEl) &&
                isRectVisibleInViewport(
                    latestOrigin.itemRect,
                    window.innerWidth,
                    window.innerHeight,
                );

            const animations: Animation[] = [];

            if (canShrinkToOrigin && titleEl) {
                const targetModalRect = toRectBox(panel.getBoundingClientRect());
                const scrolledPastHeader = (scrollEl?.scrollTop ?? 0) > 48;

                // 顶部附近按标题锚点精准归位；已向下滚读时直接从当前画面缩回，避免跳顶闪烁。
                const exitFrame = scrolledPastHeader
                    ? computeModalCenterTransitionFrame(latestOrigin.itemRect, targetModalRect)
                    : computeModalTransitionFrame({
                        sourceItemRect: latestOrigin.itemRect,
                        sourceTitleRect: latestOrigin.titleRect,
                        targetModalRect,
                        targetTitleOffset: {
                            left: titleEl.getBoundingClientRect().left - targetModalRect.left,
                            top: titleEl.getBoundingClientRect().top - targetModalRect.top,
                        },
                        sourceTitleFontSize: latestOrigin.titleFontSize,
                        targetTitleFontSize:
                            parseFloat(window.getComputedStyle(titleEl).fontSize) || 24,
                    });

                panel.style.transformOrigin = '0 0';
                panel.style.willChange = 'transform, clip-path, opacity';

                animations.push(
                    panel.animate(
                        [
                            {
                                transform: 'translate3d(0px, 0px, 0) scale(1)',
                                clipPath: FINAL_CLIP_PATH,
                                opacity: 1,
                                offset: 0,
                            },
                            {
                                opacity: 1,
                                offset: 0.62,
                            },
                            {
                                transform: `translate3d(${exitFrame.x}px, ${exitFrame.y}px, 0) scale(${exitFrame.scale})`,
                                clipPath: exitFrame.clipPath,
                                opacity: 0,
                                offset: 1,
                            },
                        ],
                        {
                            duration: CLOSE_DURATION_MS,
                            easing: IOS_EASING,
                            fill: 'forwards',
                        },
                    ),
                    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
                        duration: CLOSE_DURATION_MS,
                        easing: 'ease-out',
                        fill: 'forwards',
                    }),
                );

                if (chrome) {
                    animations.push(
                        chrome.animate([{ opacity: 1 }, { opacity: 0 }], {
                            duration: 120,
                            easing: 'ease-out',
                            fill: 'forwards',
                        }),
                    );
                }
            } else {
                const duration = reduced ? 120 : QUICK_CLOSE_DURATION_MS;
                panel.style.transformOrigin = 'center center';
                animations.push(
                    panel.animate(
                        [
                            { opacity: 1, transform: 'scale(1)' },
                            { opacity: 0, transform: reduced ? 'scale(1)' : 'scale(0.97)' },
                        ],
                        {
                            duration,
                            easing: 'ease-out',
                            fill: 'forwards',
                        },
                    ),
                    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
                        duration,
                        easing: 'ease-out',
                        fill: 'forwards',
                    }),
                );
            }

            activeAnimationsRef.current = animations;
            Promise.allSettled(animations.map((anim) => anim.finished)).then(() => {
                onCloseComplete();
            });
        },
        [cancelActiveAnimations, onCloseComplete, onCloseStart, origin],
    );

    const handleClose = useCallback(() => {
        runClose('shrink');
    }, [runClose]);

    const handleOpenInNewTab = useCallback(() => {
        window.open(docDetailPath(doc.id), '_blank', 'noopener,noreferrer');
        runClose('fade');
    }, [doc.id, runClose]);

    const handleDelete = useCallback(async () => {
        try {
            setDeleting(true);
            await deleteDoc(doc.id);
            onDeleted(doc.id);
            runClose('fade');
        } catch {
            showAlert('删除失败');
        } finally {
            setDeleting(false);
        }
    }, [doc.id, onDeleted, runClose, showAlert]);

    // 按 Esc 关闭弹窗，优先避让更高层级的图片灯箱与确认弹窗。
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' || e.defaultPrevented || hasNestedModalOpen()) {
                return;
            }
            e.preventDefault();
            handleClose();
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleClose]);

    const displayMeta = detail ?? doc;
    const isOwner = user?.username === displayMeta.owner;

    const modalNode = (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={displayMeta.title}
            className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-6"
        >
            {/* 暖墨柔化遮罩 */}
            <div
                ref={backdropRef}
                aria-hidden="true"
                onClick={handleClose}
                className="fixed inset-0 bg-[#201c17]/36 backdrop-blur-[3px]"
            />

            {/* 书页阅读浮窗 */}
            <div
                ref={panelRef}
                className="relative z-10 flex h-[min(92dvh,920px)] w-[min(880px,calc(100vw-1rem))] flex-col overflow-hidden rounded-[10px] border border-foreground/15 bg-background shadow-[0_24px_64px_-20px_rgb(24_20_16_/_34%)] sm:h-[min(88dvh,920px)] sm:w-[min(880px,calc(100vw-3rem))]"
            >
                {/* 顶部吸顶书眉操作栏：仅承载操作，文章标题留在正文标题位 */}
                <div
                    ref={chromeRef}
                    className="flex shrink-0 items-center justify-between gap-4 border-b border-foreground/12 bg-background/95 px-6 py-3.5 text-xs text-muted-foreground backdrop-blur-xs sm:px-9"
                >
                    <div className="flex items-center gap-3">
                        {isOwner && (
                            <>
                                <Link
                                    to={docEditPath(doc.id)}
                                    target="_blank"
                                    rel="noopener noreferrer"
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
                            </>
                        )}
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={handleOpenInNewTab}
                            title="在新标签页打开"
                            className="inline-flex cursor-pointer items-center gap-1.5 transition-colors duration-100 hover:text-foreground"
                        >
                            <ExternalLink aria-hidden className="h-3.5 w-3.5 stroke-[1.7]" />
                            <span>新标签页打开</span>
                        </button>
                        <span aria-hidden className="h-3.5 w-px bg-foreground/18" />
                        <button
                            type="button"
                            onClick={handleClose}
                            aria-label="关闭"
                            title="关闭"
                            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center text-muted-foreground transition-colors duration-100 hover:text-foreground"
                        >
                            <X aria-hidden className="h-4 w-4 stroke-[1.7]" />
                        </button>
                    </div>
                </div>

                {/* 正文滚动区 */}
                <div
                    ref={scrollRef}
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-8 sm:px-9 sm:pb-10"
                >
                    <DocArticle
                        doc={detail}
                        preview={doc}
                        contentLoading={loading}
                        error={error}
                        onRetry={fetchDetail}
                        titleRef={titleRef}
                        headerClassName="pt-6 sm:pt-9"
                        animateContent
                    />
                </div>
            </div>
        </div>
    );

    return createPortal(modalNode, document.body);
};

export default DocDetailModal;
