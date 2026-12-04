import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeRaw from 'rehype-raw';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import { CodeBlock, PreBlock } from '@/components/CodeBlock';
import { ImagePreview } from '@/components/ImagePreview';
import { cn } from '@/lib/utils';
import 'highlight.js/styles/github.css';
import 'katex/dist/katex.min.css';

export function MarkdownContent({ content, className }: { content: string; className?: string }) {
    return (
        <div className={cn('paper-prose prose max-w-none dark:prose-invert', className)}>
            <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeRaw, rehypeHighlight, rehypeKatex]}
                components={{
                    code: CodeBlock,
                    pre: PreBlock,
                    img: ({ src, alt, title }) => <ImagePreview src={src} alt={alt} title={title} />,
                    table: ({ node: _node, ...props }) => (
                        <div className="max-w-full overflow-x-auto">
                            <table {...props} />
                        </div>
                    ),
                }}
            >
                {content}
            </ReactMarkdown>
        </div>
    );
}
