import React, { useState, useCallback, useEffect, useRef, useId } from 'react';
import mermaid from 'mermaid';
import DOMPurify from 'dompurify';

// Mermaid 素雅纸墨主题配置
mermaid.initialize({
    startOnLoad: false,
    theme: 'base',
    themeVariables: {
        primaryColor: '#FBFAF7',
        primaryTextColor: '#201C17',
        primaryBorderColor: '#4E677D',
        secondaryColor: '#F4F3EF',
        secondaryTextColor: '#201C17',
        secondaryBorderColor: '#6C7D6F',
        tertiaryColor: '#F7F6F2',
        tertiaryTextColor: '#201C17',
        tertiaryBorderColor: '#967658',
        lineColor: '#7A7064',
        textColor: '#201C17',
        mainBkg: '#FBFAF7',
        nodeBorder: '#7A7064',
        clusterBkg: '#F6F5F1',
        clusterBorder: '#D5D2CA',
        actorBkg: '#F4F3EF',
        actorBorder: '#8B7F70',
        actorTextColor: '#201C17',
        signalColor: '#6B6257',
        labelColor: '#201C17',
        pie1: '#537088',
        pie2: '#6B8570',
        pie3: '#AA7E54',
        pie4: '#96594B',
        pie5: '#776D85',
        pie6: '#8B7F70',
        pie7: '#4E7576',
        pie8: '#BC9F76',
    },
});

interface MermaidBlockProps {
    code: string;
}

const MermaidBlock: React.FC<MermaidBlockProps> = ({ code }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [svg, setSvg] = useState<string>('');
    const [error, setError] = useState<string | null>(null);
    const id = useId();
    const mermaidId = `mermaid${id.replace(/:/g, '-')}`;

    useEffect(() => {
        let isMounted = true;

        const renderMermaid = async () => {
            try {
                const { svg: renderedSvg } = await mermaid.render(mermaidId, code);
                if (isMounted) {
                    const safeSvg = DOMPurify.sanitize(renderedSvg, {
                        USE_PROFILES: { svg: true, svgFilters: true },
                        ADD_TAGS: ['foreignObject'],
                        ADD_ATTR: ['id', 'width', 'height', 'viewBox', 'preserveAspectRatio', 'style'],
                    });
                    setSvg(safeSvg);
                    setError(null);
                }
            } catch {
                if (isMounted) {
                    setError('图表渲染失败，请检查 Mermaid 语法');
                }
            }
        };

        renderMermaid();

        return () => {
            isMounted = false;
        };
    }, [code, mermaidId]);

    if (error) {
        return (
            <div className="my-6 border-l-2 border-destructive pl-4">
                <p className="text-sm text-destructive">图表错误: {error}</p>
                <pre className="mt-2 overflow-auto text-xs text-muted-foreground">{code}</pre>
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className="mermaid flex justify-center"
            dangerouslySetInnerHTML={{ __html: svg }}
        />
    );
};

interface CodeBlockProps {
    className?: string;
    children?: React.ReactNode;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({ className, children, ...props }) => {
    const [copied, setCopied] = useState(false);

    const match = /language-(\w+)/.exec(className || '');
    const language = match ? match[1] : '';

    const getCodeString = (node: React.ReactNode): string => {
        if (typeof node === 'string') {
            return node;
        }
        if (Array.isArray(node)) {
            return node.map(getCodeString).join('');
        }
        if (node && typeof node === 'object' && 'props' in node) {
            const element = node as React.ReactElement<{ children?: React.ReactNode }>;
            return getCodeString(element.props.children);
        }
        return '';
    };

    const code = getCodeString(children);

    const handleCopy = useCallback(async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            console.error('Failed to copy code');
        }
    }, [code]);

    // 没有语言样式时显示行内代码
    if (!className) {
        return <code {...props}>{children}</code>;
    }

    // Mermaid 代码块使用专用组件渲染
    if (language === 'mermaid') {
        return <MermaidBlock code={code} />;
    }

    return (
        <div>
            <div className="mb-2.5 flex items-center justify-between border-b border-foreground/10 pb-1.5 text-xs text-muted-foreground">
                <span className="font-mono">{language || '代码'}</span>
                <button
                    type="button"
                    onClick={handleCopy}
                    className="cursor-pointer transition-colors duration-100 hover:text-foreground"
                >
                    {copied ? '已复制' : '复制'}
                </button>
            </div>
            <code
                className={`${className} block overflow-x-auto`}
                style={{
                    scrollbarWidth: 'thin',
                    scrollbarColor: 'var(--border) transparent',
                }}
                {...props}
            >
                {children}
            </code>
        </div>
    );
};

export default CodeBlock;

interface PreBlockProps {
    children?: React.ReactNode;
}

export const PreBlock: React.FC<PreBlockProps> = ({ children, ...props }) => {
    // 检查预格式化区域是否包含 Mermaid 代码块
    const isMermaid = React.Children.toArray(children).some((child) => {
        if (React.isValidElement(child)) {
            const className = (child.props as { className?: string })?.className || '';
            return /language-mermaid/.test(className);
        }
        return false;
    });

    // Mermaid 图表不套用代码区域样式
    if (isMermaid) {
        return children as React.ReactElement;
    }

    return <pre {...props}>{children}</pre>;
};
