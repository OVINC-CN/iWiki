import type React from 'react';
import { useState, useCallback } from 'react';
import { Dialog, DialogPortal, DialogOverlay } from '@/components/ui/dialog';

interface ImagePreviewProps {
    src?: string;
    alt?: string;
    title?: string;
}

export const ImagePreview: React.FC<ImagePreviewProps> = ({ src, alt, title, ...props }) => {
    const [open, setOpen] = useState(false);
    const [scale, setScale] = useState(1);

    const handleZoomIn = useCallback(() => {
        setScale((prev) => Math.min(prev + 0.25, 3));
    }, []);

    const handleZoomOut = useCallback(() => {
        setScale((prev) => Math.max(prev - 0.25, 0.5));
    }, []);

    const handleReset = useCallback(() => {
        setScale(1);
    }, []);

    const handleClose = useCallback(() => {
        setOpen(false);
        setScale(1);
    }, []);

    if (!src) {
        return null;
    }

    return (
        <>
            <img
                src={src}
                alt={alt || ''}
                title={title}
                className="cursor-zoom-in"
                onClick={() => setOpen(true)}
                {...props}
            />
            <Dialog open={open} onOpenChange={handleClose}>
                <DialogPortal>
                    <DialogOverlay className="bg-[#1b1814]/88" />
                    <div className="fixed inset-0 z-50 flex items-center justify-center">
                        <div className="absolute right-6 top-5 z-50 flex items-center gap-4 text-xs text-[#f5f0e6]/85">
                            <button
                                type="button"
                                onClick={handleZoomOut}
                                className="cursor-pointer transition-colors duration-100 hover:text-[#f5f0e6]"
                            >
                                缩小
                            </button>
                            <button
                                type="button"
                                onClick={handleReset}
                                className="cursor-pointer tabular-nums transition-colors duration-100 hover:text-[#f5f0e6]"
                            >
                                {Math.round(scale * 100)}%
                            </button>
                            <button
                                type="button"
                                onClick={handleZoomIn}
                                className="cursor-pointer transition-colors duration-100 hover:text-[#f5f0e6]"
                            >
                                放大
                            </button>
                            <span aria-hidden className="text-[#f5f0e6]/30">|</span>
                            <button
                                type="button"
                                onClick={handleClose}
                                className="cursor-pointer transition-colors duration-100 hover:text-[#f5f0e6]"
                            >
                                关闭
                            </button>
                        </div>
                        <div
                            className="max-h-[88vh] max-w-[90vw] overflow-auto"
                            onClick={handleClose}
                        >
                            <img
                                src={src}
                                alt={alt || ''}
                                className="max-w-none"
                                style={{ transform: `scale(${scale})`, transformOrigin: 'center center' }}
                                onClick={(e) => e.stopPropagation()}
                            />
                        </div>
                    </div>
                </DialogPortal>
            </Dialog>
        </>
    );
};

export default ImagePreview;
