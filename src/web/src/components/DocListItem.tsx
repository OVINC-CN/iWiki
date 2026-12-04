import { Link } from 'react-router';
import { docDetailPath } from '@/routes';
import type { DocList } from '@/types';
import { formatDateShort } from '@/utils/date';

export function DocListItem({ doc }: { doc: DocList }) {
    const author = doc.owner_nick_name || doc.owner;

    return (
        <li className="border-b border-foreground/12">
            <Link
                to={docDetailPath(doc.id)}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start justify-between gap-6 py-6"
            >
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                        <time dateTime={doc.created_at} className="tabular-nums tracking-wide">
                            {formatDateShort(doc.created_at)}
                        </time>
                        <span aria-hidden>·</span>
                        <span className="truncate">{author}</span>
                        {!doc.is_public && (
                            <>
                                <span aria-hidden>·</span>
                                <span className="text-destructive">私密</span>
                            </>
                        )}
                    </div>

                    <h2 className="mt-2 break-words text-base font-semibold leading-snug text-foreground transition-colors duration-100 group-hover:text-primary group-hover:underline group-hover:decoration-primary/35 group-hover:underline-offset-4 sm:text-[1.0625rem]">
                        {doc.title}
                    </h2>

                    {doc.tags.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                            {doc.tags.slice(0, 4).map((tag) => (
                                <span key={tag}>#{tag}</span>
                            ))}
                            {doc.tags.length > 4 && (
                                <span>+{doc.tags.length - 4}</span>
                            )}
                        </div>
                    )}
                </div>

                {doc.header_img && (
                    <img
                        src={doc.header_img}
                        alt=""
                        loading="lazy"
                        className="mt-1 aspect-[4/3] w-24 shrink-0 object-cover opacity-90 transition-opacity duration-100 group-hover:opacity-100 sm:w-28"
                    />
                )}
            </Link>
        </li>
    );
}
