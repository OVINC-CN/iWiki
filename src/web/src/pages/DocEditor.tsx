import type React from 'react';
import { useState, useEffect, useCallback, useLayoutEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router';
import { getDocDetail, createDoc, updateDoc, getTags } from '@/api';
import { useApp } from '@/contexts/useApp';
import { useModal } from '@/contexts/useModal';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { uploadFileToCOS } from '@/utils/cos';
import { Loading } from '@/components/Loading';
import { MarkdownContent } from '@/components/MarkdownContent';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import { docDetailPath, pagePaths } from '@/routes';
import type { TagInfo, EditDocRequest } from '@/types';
import {
    Bold,
    Italic,
    Strikethrough,
    Heading2,
    Quote,
    Code,
    FileCode,
    LinkIcon,
    Image,
    Paperclip,
    List,
    ListOrdered,
    CheckSquare,
    Calculator,
    GitBranch,
} from 'lucide-react';

type EditorView = 'edit' | 'preview' | 'split';

const ToolbarButton = ({
    icon: Icon,
    tooltip,
    onClick,
}: {
    icon: React.ElementType;
    tooltip: string;
    onClick: () => void;
}) => (
    <TooltipProvider>
        <Tooltip>
            <TooltipTrigger asChild>
                <button
                    type="button"
                    aria-label={tooltip}
                    onClick={onClick}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center text-muted-foreground transition-colors duration-100 hover:text-foreground"
                >
                    <Icon className="h-4 w-4 stroke-[1.6]" />
                </button>
            </TooltipTrigger>
            <TooltipContent>
                <p>{tooltip}</p>
            </TooltipContent>
        </Tooltip>
    </TooltipProvider>
);

function EditorPanes({
    view,
    textareaRef,
    textareaProps,
}: {
    view: EditorView;
    textareaRef: React.RefObject<HTMLTextAreaElement | null>;
    textareaProps: React.ComponentPropsWithoutRef<'textarea'> & { value: string };
}) {
    const previewRef = useRef<HTMLDivElement>(null);
    const syncedScroll = useRef<{ element: HTMLElement; top: number } | null>(null);
    const isSplit = view === 'split';

    const syncScroll = useCallback((source: HTMLElement | null, target: HTMLElement | null) => {
        if (!source?.clientHeight || !target?.clientHeight) {
            return;
        }

        // 忽略联动产生的滚动事件，避免两栏反复修正位置。
        const synced = syncedScroll.current;
        if (synced?.element === source) {
            syncedScroll.current = null;
            if (source.scrollTop === synced.top) {
                return;
            }
        }

        const sourceRange = source.scrollHeight - source.clientHeight;
        const targetRange = target.scrollHeight - target.clientHeight;
        if (sourceRange <= 0 || targetRange <= 0) {
            return;
        }

        const progress = Math.min(1, Math.max(0, source.scrollTop / sourceRange));
        const previousTop = target.scrollTop;
        target.scrollTop = progress * targetRange;
        if (target.scrollTop !== previousTop) {
            syncedScroll.current = { element: target, top: target.scrollTop };
        }
    }, []);

    useLayoutEffect(() => {
        syncedScroll.current = null;
        if (isSplit) {
            syncScroll(textareaRef.current, previewRef.current);
        }
    }, [isSplit, syncScroll, textareaRef]);

    return (
        <div className="flex min-h-0 flex-1">
            <div className={cn(
                'min-w-0 flex-1 flex-col',
                view === 'preview' ? 'hidden' : 'flex',
                isSplit && 'md:border-r md:border-foreground/12 md:pr-8',
            )}>
                {isSplit && (
                    <div className="hidden pt-3 text-xs text-muted-foreground md:block">
                        编辑
                    </div>
                )}
                <textarea
                    {...textareaProps}
                    ref={textareaRef}
                    aria-label="文章内容"
                    className="min-h-0 flex-1 resize-none border-0 bg-transparent py-4 font-mono text-sm leading-[1.9] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-0"
                    placeholder="开始写作…"
                    onScroll={isSplit
                        ? (e) => syncScroll(e.currentTarget, previewRef.current)
                        : undefined}
                />
            </div>
            {view !== 'edit' && (
                <div className={cn(
                    'min-w-0 flex-1 flex-col',
                    isSplit ? 'hidden md:flex md:pl-8' : 'flex',
                )}>
                    {isSplit && (
                        <div className="pt-3 text-xs text-muted-foreground">预览</div>
                    )}
                    <div
                        ref={previewRef}
                        className={cn('py-4', isSplit && 'min-h-0 flex-1 overflow-auto')}
                        role={isSplit ? 'region' : undefined}
                        aria-label={isSplit ? '预览' : undefined}
                        tabIndex={isSplit ? 0 : undefined}
                        onScroll={isSplit
                            ? (e) => syncScroll(e.currentTarget, textareaRef.current)
                            : undefined}
                    >
                        <MarkdownContent
                            content={textareaProps.value || '*开始输入内容查看预览…*'}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}

export const DocEditor: React.FC<{ id?: string }> = ({ id }) => {
    const navigate = useNavigate();
    const { hasPermission } = useApp();
    const { showAlert } = useModal();
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const fileUploadRef = useRef<HTMLInputElement>(null);

    const isEditing = !!id;
    const canUpload = hasPermission('upload_file');

    const [loading, setLoading] = useState(isEditing);
    const [saving, setSaving] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<number | null>(null);

    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [headerImg, setHeaderImg] = useState('');
    const [isPublic, setIsPublic] = useState(true);
    const [tags, setTags] = useState<string[]>([]);
    const [tagInput, setTagInput] = useState('');
    const [allTags, setAllTags] = useState<TagInfo[]>([]);

    const [view, setView] = useState<EditorView>('edit');
    const [showTagSuggestions, setShowTagSuggestions] = useState(false);

    const isPreview = view === 'preview';

    useDocumentTitle(isEditing && title ? title : '写文章');

    // 编辑时加载已有文档
    useEffect(() => {
        if (isEditing && id) {
            const fetchDoc = async () => {
                try {
                    const response = await getDocDetail(id);
                    const doc = response.data.data;
                    setTitle(doc.title);
                    setContent(doc.content);
                    setHeaderImg(doc.header_img || '');
                    setIsPublic(doc.is_public);
                    setTags(doc.tags.map((t) => t));
                } catch {
                    navigate(pagePaths.home);
                } finally {
                    setLoading(false);
                }
            };
            fetchDoc();
        } else {
            // 新建时读取本地草稿
            const cached = localStorage.getItem('doc_draft');
            if (cached) {
                try {
                    const data = JSON.parse(cached);
                    // 仅恢复最近 24 小时内保存的草稿
                    if (Date.now() - data.updatedAt < 24 * 60 * 60 * 1000) {
                        setTitle(data.title || '');
                        setContent(data.content || '');
                        setHeaderImg(data.headerImg || '');
                        setIsPublic(data.isPublic ?? true);
                        setTags(data.tags || []);
                    }
                } catch {
                    console.error('Failed to load draft');
                }
            }
            setLoading(false);
        }
    }, [id, isEditing, navigate]);

    // 内容变化后保存本地草稿
    useEffect(() => {
        if (!isEditing && !loading) {
            const timer = setTimeout(() => {
                const data = {
                    title,
                    content,
                    headerImg,
                    isPublic,
                    tags,
                    updatedAt: Date.now(),
                };
                localStorage.setItem('doc_draft', JSON.stringify(data));
            }, 1000); // 延迟合并保存
            return () => clearTimeout(timer);
        }
    }, [title, content, headerImg, isPublic, tags, isEditing, loading]);

    // 加载全部标签供编辑时选择
    useEffect(() => {
        const fetchTags = async () => {
            try {
                const response = await getTags();
                setAllTags(response.data.data || []);
            } catch {
                console.error('Failed to fetch tags');
            }
        };
        fetchTags();
    }, []);

    const handleSave = useCallback(async () => {
        if (!title.trim()) {
            showAlert('请输入文章标题');
            return;
        }
        if (!content.trim()) {
            showAlert('请输入文章内容');
            return;
        }

        try {
            setSaving(true);
            const data: EditDocRequest = {
                title: title.trim(),
                content,
                header_img: headerImg || '',
                is_public: isPublic,
                tags,
            };

            if (isEditing && id) {
                await updateDoc(id, data);
                navigate(docDetailPath(id));
            } else {
                const response = await createDoc(data);
                localStorage.removeItem('doc_draft');
                navigate(docDetailPath(response.data.data.id));
            }
        } catch {
            showAlert('保存失败，请重试');
        } finally {
            setSaving(false);
        }
    }, [title, content, headerImg, isPublic, tags, isEditing, id, navigate, showAlert]);

    const handleHeaderImageUpload = useCallback(async (file: File) => {
        if (!canUpload) {
            showAlert('您没有上传图片的权限');
            return;
        }

        try {
            setUploadProgress(0);
            const url = await uploadFileToCOS(file, setUploadProgress);
            setHeaderImg(url);
        } catch {
            showAlert('图片上传失败');
        } finally {
            setUploadProgress(null);
        }
    }, [canUpload, showAlert]);

    const handleHeaderImagePaste = useCallback((e: React.ClipboardEvent) => {
        const items = e.clipboardData?.items;
        if (!items) {
            return;
        }

        for (const item of items) {
            if (item.type.startsWith('image/')) {
                e.preventDefault();
                const file = item.getAsFile();
                if (file) {
                    handleHeaderImageUpload(file);
                }
                break;
            }
        }
    }, [handleHeaderImageUpload]);

    const handleHeaderImageDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        const files = e.dataTransfer?.files;
        if (!files) {
            return;
        }

        for (const file of files) {
            if (file.type.startsWith('image/')) {
                handleHeaderImageUpload(file);
                break;
            }
        }
    }, [handleHeaderImageUpload]);

    const handleAddTag = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            const newTag = tagInput.trim();
            if (newTag && !tags.includes(newTag)) {
                setTags([...tags, newTag]);
            }
            setTagInput('');
            setShowTagSuggestions(false);
        }
    }, [tagInput, tags]);

    const handleSelectTag = useCallback((tagName: string) => {
        if (!tags.includes(tagName)) {
            setTags([...tags, tagName]);
        }
        setTagInput('');
        setShowTagSuggestions(false);
    }, [tags]);

    const handleRemoveTag = useCallback((tagToRemove: string) => {
        setTags(tags.filter((t) => t !== tagToRemove));
    }, [tags]);

    const handleImageUpload = useCallback(async (file: File) => {
        if (!canUpload) {
            showAlert('您没有上传图片的权限');
            return;
        }

        try {
            setUploadProgress(0);
            const url = await uploadFileToCOS(file, setUploadProgress);

            const textarea = textareaRef.current;
            if (textarea) {
                const start = textarea.selectionStart;
                const end = textarea.selectionEnd;
                const imageMarkdown = `![${file.name}](${url})`;
                const newContent = content.substring(0, start) + imageMarkdown + content.substring(end);
                setContent(newContent);

                setTimeout(() => {
                    textarea.focus();
                    const newPos = start + imageMarkdown.length;
                    textarea.setSelectionRange(newPos, newPos);
                }, 0);
            }
        } catch {
            showAlert('图片上传失败');
        } finally {
            setUploadProgress(null);
        }
    }, [canUpload, content, showAlert]);

    const handleFileUpload = useCallback(async (file: File) => {
        if (!canUpload) {
            showAlert('您没有上传图片的权限');
            return;
        }

        try {
            setUploadProgress(0);
            const url = await uploadFileToCOS(file, setUploadProgress);

            const textarea = textareaRef.current;
            if (textarea) {
                const start = textarea.selectionStart;
                const end = textarea.selectionEnd;
                const fileMarkdown = `[${file.name}](${url})`;
                const newContent = content.substring(0, start) + fileMarkdown + content.substring(end);
                setContent(newContent);

                setTimeout(() => {
                    textarea.focus();
                    const newPos = start + fileMarkdown.length;
                    textarea.setSelectionRange(newPos, newPos);
                }, 0);
            }
        } catch {
            showAlert('图片上传失败');
        } finally {
            setUploadProgress(null);
        }
    }, [canUpload, content, showAlert]);

    const handlePaste = useCallback((e: React.ClipboardEvent) => {
        const items = e.clipboardData?.items;
        if (!items) {
            return;
        }

        for (const item of items) {
            if (item.type.startsWith('image/')) {
                e.preventDefault();
                const file = item.getAsFile();
                if (file) {
                    handleImageUpload(file);
                }
                break;
            }
        }
    }, [handleImageUpload]);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        const files = e.dataTransfer?.files;
        if (!files) {
            return;
        }

        for (const file of files) {
            if (file.type.startsWith('image/')) {
                handleImageUpload(file);
                break;
            }
        }
    }, [handleImageUpload]);

    const insertMarkdown = useCallback((prefix: string, suffix = '') => {
        const textarea = textareaRef.current;
        if (!textarea) {
            return;
        }

        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const selectedText = content.substring(start, end);
        const newContent = content.substring(0, start) + prefix + selectedText + suffix + content.substring(end);
        setContent(newContent);

        setTimeout(() => {
            textarea.focus();
            const newPos = start + prefix.length + selectedText.length + suffix.length;
            textarea.setSelectionRange(newPos, newPos);
        }, 0);
    }, [content]);

    const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Tab') {
            e.preventDefault();
            const textarea = textareaRef.current;
            if (!textarea) {
                return;
            }

            const spaces = '    ';
            // 使用编辑命令保留撤销历史
            document.execCommand('insertText', false, spaces);
        }
    }, []);

    if (loading) {
        return <Loading fullPage text="加载中…" />;
    }

    const filteredTagSuggestions = allTags.filter(
        (t) => !tags.includes(t.name) && t.name.toLowerCase().includes(tagInput.toLowerCase()),
    );

    return (
        <div className={cn('flex flex-col', !isPreview && 'h-[calc(100vh-5.5rem)] min-h-[36rem]')}>
            {/* 稿纸顶部标题行 */}
            <header className="flex h-12 items-center justify-between gap-4 border-b border-foreground/15 pb-2">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                    <Link
                        to={id ? docDetailPath(id) : pagePaths.home}
                        className="shrink-0 text-xs text-muted-foreground transition-colors duration-100 hover:text-foreground"
                    >
                        ← 返回
                    </Link>
                    <span aria-hidden className="h-3.5 w-px shrink-0 bg-foreground/18" />
                    <input
                        type="text"
                        placeholder="无题…"
                        className="w-full min-w-0 bg-transparent text-base font-bold text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground/60 sm:text-lg"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                    />
                </div>

                <div className="flex shrink-0 items-center gap-4 text-sm">
                    <ToggleGroup
                        type="single"
                        size="sm"
                        variant="outline"
                        aria-label="文稿视图"
                        className="hidden md:flex"
                        value={view}
                        onValueChange={(value) => {
                            if (value === 'edit' || value === 'preview' || value === 'split') {
                                setView(value);
                            }
                        }}
                    >
                        <ToggleGroupItem value="edit" className="data-[state=on]:bg-accent">
                            编辑
                        </ToggleGroupItem>
                        <ToggleGroupItem value="preview" className="data-[state=on]:bg-accent">
                            预览
                        </ToggleGroupItem>
                        <ToggleGroupItem value="split" className="data-[state=on]:bg-accent">
                            分栏
                        </ToggleGroupItem>
                    </ToggleGroup>
                    <button
                        type="button"
                        onClick={() => setView(isPreview ? 'edit' : 'preview')}
                        className="cursor-pointer text-muted-foreground transition-colors duration-100 hover:text-foreground md:hidden"
                    >
                        {isPreview ? '编辑' : '预览'}
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        disabled={saving}
                        className="cursor-pointer text-muted-foreground transition-colors duration-100 hover:text-foreground disabled:opacity-40"
                    >
                        取消
                    </button>
                    <Button size="sm" onClick={handleSave} disabled={saving}>
                        {saving ? '保存中…' : isEditing ? '更新' : '发布'}
                    </Button>
                </div>
            </header>

            {/* 极简工具行 */}
            <div className={cn(
                'flex items-center gap-1 overflow-x-auto border-b border-foreground/12 py-1',
                isPreview && 'hidden',
            )}>
                <ToolbarButton icon={Bold} tooltip="粗体" onClick={() => insertMarkdown('**', '**')} />
                <ToolbarButton icon={Italic} tooltip="斜体" onClick={() => insertMarkdown('*', '*')} />
                <ToolbarButton icon={Strikethrough} tooltip="删除线" onClick={() => insertMarkdown('~~', '~~')} />
                <span aria-hidden className="mx-1.5 h-3.5 w-px bg-foreground/15" />
                <ToolbarButton icon={Heading2} tooltip="标题" onClick={() => insertMarkdown('## ')} />
                <ToolbarButton icon={Quote} tooltip="引用" onClick={() => insertMarkdown('> ')} />
                <span aria-hidden className="mx-1.5 h-3.5 w-px bg-foreground/15" />
                <ToolbarButton icon={Code} tooltip="代码" onClick={() => insertMarkdown('`', '`')} />
                <ToolbarButton icon={FileCode} tooltip="代码块" onClick={() => insertMarkdown('```\n', '\n```')} />
                <ToolbarButton icon={LinkIcon} tooltip="链接" onClick={() => insertMarkdown('[', '](url)')} />
                <ToolbarButton icon={Image} tooltip="图片" onClick={() => fileInputRef.current?.click()} />
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                            handleImageUpload(file);
                            e.target.value = '';
                        }
                    }}
                />
                <ToolbarButton icon={Paperclip} tooltip="文件" onClick={() => fileUploadRef.current?.click()} />
                <input
                    type="file"
                    ref={fileUploadRef}
                    className="hidden"
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                            handleFileUpload(file);
                            e.target.value = '';
                        }
                    }}
                />
                <span aria-hidden className="mx-1.5 h-3.5 w-px bg-foreground/15" />
                <ToolbarButton icon={List} tooltip="无序列表" onClick={() => insertMarkdown('- ')} />
                <ToolbarButton icon={ListOrdered} tooltip="有序列表" onClick={() => insertMarkdown('1. ')} />
                <ToolbarButton icon={CheckSquare} tooltip="任务列表" onClick={() => insertMarkdown('- [ ] ')} />
                <span aria-hidden className="mx-1.5 h-3.5 w-px bg-foreground/15" />
                <ToolbarButton icon={Calculator} tooltip="数学公式" onClick={() => insertMarkdown('$', '$')} />
                <ToolbarButton icon={GitBranch} tooltip="Mermaid图表" onClick={() => insertMarkdown('```mermaid\ngraph TD\n  A --> B\n', '\n```')} />
            </div>

            <EditorPanes
                view={view}
                textareaRef={textareaRef}
                textareaProps={{
                    value: content,
                    onChange: (e) => setContent(e.target.value),
                    onKeyDown: handleKeyDown,
                    onPaste: handlePaste,
                    onDrop: handleDrop,
                    onDragOver: (e) => e.preventDefault(),
                }}
            />

            {/* 底部文稿属性 */}
            <div className={cn('border-t border-foreground/15 py-4', isPreview && 'hidden')}>
                <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
                    <div className="min-w-[200px] flex-1">
                        <div className="flex items-center justify-between">
                            <label className="text-[11px] tracking-[0.08em] text-muted-foreground">头图 URL</label>
                            {canUpload && (
                                <label className="cursor-pointer text-xs text-primary underline decoration-primary/40 underline-offset-4 transition-colors duration-100 hover:decoration-primary">
                                    上传图片
                                    <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) {
                                                handleHeaderImageUpload(file);
                                            }
                                        }}
                                    />
                                </label>
                            )}
                        </div>
                        <Input
                            type="url"
                            className="h-8 text-sm"
                            placeholder="https://example.com/image.jpg"
                            value={headerImg}
                            onChange={(e) => setHeaderImg(e.target.value)}
                            onPaste={handleHeaderImagePaste}
                            onDrop={handleHeaderImageDrop}
                            onDragOver={(e) => e.preventDefault()}
                        />
                    </div>

                    <div className="min-w-[200px] flex-1">
                        <label className="block text-[11px] tracking-[0.08em] text-muted-foreground">标签</label>
                        <div className="relative">
                            <div
                                className="flex min-h-8 max-h-20 w-full cursor-text flex-wrap items-center gap-x-3 gap-y-1 overflow-y-auto border-b border-foreground/25 py-1 text-sm transition-colors duration-100 focus-within:border-foreground"
                                onClick={() => setShowTagSuggestions(true)}
                            >
                                {tags.map((tag) => (
                                    <span key={tag} className="inline-flex items-center gap-1 text-sm text-foreground">
                                        <span>#{tag}</span>
                                        <button
                                            type="button"
                                            aria-label={`移除 ${tag}`}
                                            className="cursor-pointer text-muted-foreground transition-colors duration-100 hover:text-destructive"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleRemoveTag(tag);
                                            }}
                                        >
                                            ×
                                        </button>
                                    </span>
                                ))}
                                <input
                                    type="text"
                                    className="min-w-24 flex-1 bg-transparent outline-none placeholder:text-muted-foreground/75"
                                    placeholder={tags.length === 0 ? '输入标签后按回车…' : ''}
                                    value={tagInput}
                                    onChange={(e) => setTagInput(e.target.value)}
                                    onKeyDown={handleAddTag}
                                    onFocus={() => setShowTagSuggestions(true)}
                                />
                            </div>
                            {showTagSuggestions && (
                                <>
                                    <div className="fixed inset-0 z-10" onClick={() => setShowTagSuggestions(false)} />
                                    <div className="paper-slip absolute bottom-full left-0 right-0 z-50 mb-2 max-h-56 overflow-auto py-1" style={{ minWidth: 200 }}>
                                        {filteredTagSuggestions.map((tag) => (
                                            <button
                                                key={tag.id}
                                                type="button"
                                                className="flex w-full cursor-pointer items-center gap-1.5 px-3 py-1.5 text-left text-sm text-foreground transition-colors duration-100 hover:bg-foreground/[0.05]"
                                                onClick={() => handleSelectTag(tag.name)}
                                            >
                                                <span className="text-muted-foreground">#</span>
                                                <span>{tag.name}</span>
                                            </button>
                                        ))}
                                        {filteredTagSuggestions.length === 0 && (
                                            <div className="px-3 py-1.5 text-sm text-muted-foreground">
                                                {tagInput ? `按回车创建 “${tagInput}”` : '输入以创建标签'}
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="space-y-1">
                        <span className="block text-[11px] tracking-[0.08em] text-muted-foreground">可见性</span>
                        <div className="flex h-8 items-center gap-4 text-sm">
                            <button
                                type="button"
                                onClick={() => setIsPublic(true)}
                                className={cn(
                                    'cursor-pointer pb-0.5 transition-colors duration-100',
                                    isPublic
                                        ? 'border-b border-foreground font-semibold text-foreground'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                公开
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsPublic(false)}
                                className={cn(
                                    'cursor-pointer pb-0.5 transition-colors duration-100',
                                    !isPublic
                                        ? 'border-b border-destructive font-semibold text-destructive'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                私密
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* 上传进度 */}
            {uploadProgress !== null && (
                <div className="paper-slip fixed bottom-5 right-6 min-w-[200px] px-4 py-3">
                    <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                        <span>上传中…</span>
                        <span className="tabular-nums text-foreground">{uploadProgress}%</span>
                    </div>
                    <div className="h-px bg-foreground/15">
                        <div className="h-full bg-foreground" style={{ width: `${uploadProgress}%` }} />
                    </div>
                </div>
            )}
        </div>
    );
};

export default DocEditor;
