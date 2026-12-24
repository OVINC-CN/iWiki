export interface RectBox {
    top: number;
    left: number;
    width: number;
    height: number;
    right: number;
    bottom: number;
}

export interface PointOffset {
    left: number;
    top: number;
}

export interface ModalOriginSnapshot {
    itemRect: RectBox;
    titleRect: RectBox;
    titleFontSize: number;
}

export interface DocModalOrigin {
    snapshot: ModalOriginSnapshot;
    getCurrentSnapshot: () => ModalOriginSnapshot | null;
}

export interface ComputeTransitionParams {
    sourceItemRect: RectBox;
    sourceTitleRect: RectBox;
    targetModalRect: RectBox;
    targetTitleOffset: PointOffset;
    sourceTitleFontSize: number;
    targetTitleFontSize: number;
}

export interface ModalTransformFrame {
    x: number;
    y: number;
    scale: number;
    clipPath: string;
}

const MIN_SCALE = 0.55;
const MAX_SCALE = 0.92;
const MIN_VISIBLE_CLIP = 24;
const CLIP_BLEED_PX = 4;
const BASE_INITIAL_RADIUS_PX = 14;

export function toRectBox(rect: RectBox): RectBox {
    return {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        right: rect.right,
        bottom: rect.bottom,
    };
}

function clamp(value: number, min: number, max: number): number {
    if (max <= min) {
        return min;
    }
    return Math.min(Math.max(value, min), max);
}

function roundPx(value: number): number {
    return Math.round(value * 100) / 100;
}

function resolveInsetPair(
    rawStart: number,
    rawEnd: number,
    span: number,
): [number, number] {
    const safeSpan = Math.max(span, MIN_VISIBLE_CLIP);
    let start = clamp(rawStart, 0, safeSpan);
    let end = clamp(rawEnd, 0, safeSpan);

    const maxSum = Math.max(0, safeSpan - MIN_VISIBLE_CLIP);
    const total = start + end;
    if (total > maxSum && total > 0) {
        const ratio = maxSum / total;
        start *= ratio;
        end *= ratio;
    }

    return [roundPx(start), roundPx(end)];
}

// 计算以弹窗左上角为原点、使正文标题对齐列表项标题的等比缩放与裁切帧。
export function computeModalTransitionFrame({
    sourceItemRect,
    sourceTitleRect,
    targetModalRect,
    targetTitleOffset,
    sourceTitleFontSize,
    targetTitleFontSize,
}: ComputeTransitionParams): ModalTransformFrame {
    const rawScale =
        sourceTitleFontSize > 0 && targetTitleFontSize > 0
            ? sourceTitleFontSize / targetTitleFontSize
            : 0.72;
    const scale = roundPx(clamp(rawScale, MIN_SCALE, MAX_SCALE));

    const x = roundPx(sourceTitleRect.left - targetModalRect.left - targetTitleOffset.left * scale);
    const y = roundPx(sourceTitleRect.top - targetModalRect.top - targetTitleOffset.top * scale);

    const modalWidth = Math.max(targetModalRect.width, MIN_VISIBLE_CLIP);
    const modalHeight = Math.max(targetModalRect.height, MIN_VISIBLE_CLIP);

    // 将列表项矩形逆映射到未缩放的弹窗局部坐标系，四周预留微幅余量避免裁切字形边缘。
    const localLeft = (sourceItemRect.left - CLIP_BLEED_PX - targetModalRect.left - x) / scale;
    const localRight = (sourceItemRect.right + CLIP_BLEED_PX - targetModalRect.left - x) / scale;
    const localTop = (sourceItemRect.top - CLIP_BLEED_PX - targetModalRect.top - y) / scale;
    const localBottom = (sourceItemRect.bottom + CLIP_BLEED_PX - targetModalRect.top - y) / scale;

    const [insetLeft, insetRight] = resolveInsetPair(localLeft, modalWidth - localRight, modalWidth);
    const [insetTop, insetBottom] = resolveInsetPair(localTop, modalHeight - localBottom, modalHeight);
    const radius = roundPx(BASE_INITIAL_RADIUS_PX / scale);

    return {
        x,
        y,
        scale,
        clipPath: `inset(${insetTop}px ${insetRight}px ${insetBottom}px ${insetLeft}px round ${radius}px)`,
    };
}

// 正文已向下滚动时，以列表项中心为目标计算不跳顶的缩回帧。
export function computeModalCenterTransitionFrame(
    sourceItemRect: RectBox,
    targetModalRect: RectBox,
): ModalTransformFrame {
    const modalWidth = Math.max(targetModalRect.width, MIN_VISIBLE_CLIP);
    const modalHeight = Math.max(targetModalRect.height, MIN_VISIBLE_CLIP);
    const rawScale = sourceItemRect.width / modalWidth;
    const scale = roundPx(clamp(rawScale, MIN_SCALE, MAX_SCALE));

    const sourceCenterX = sourceItemRect.left + sourceItemRect.width / 2;
    const sourceCenterY = sourceItemRect.top + sourceItemRect.height / 2;
    const x = roundPx(sourceCenterX - targetModalRect.left - (modalWidth * scale) / 2);
    const y = roundPx(sourceCenterY - targetModalRect.top - (modalHeight * scale) / 2);

    const localLeft = (sourceItemRect.left - CLIP_BLEED_PX - targetModalRect.left - x) / scale;
    const localRight = (sourceItemRect.right + CLIP_BLEED_PX - targetModalRect.left - x) / scale;
    const localTop = (sourceItemRect.top - CLIP_BLEED_PX - targetModalRect.top - y) / scale;
    const localBottom = (sourceItemRect.bottom + CLIP_BLEED_PX - targetModalRect.top - y) / scale;

    const [insetLeft, insetRight] = resolveInsetPair(localLeft, modalWidth - localRight, modalWidth);
    const [insetTop, insetBottom] = resolveInsetPair(localTop, modalHeight - localBottom, modalHeight);
    const radius = roundPx(BASE_INITIAL_RADIUS_PX / scale);

    return {
        x,
        y,
        scale,
        clipPath: `inset(${insetTop}px ${insetRight}px ${insetBottom}px ${insetLeft}px round ${radius}px)`,
    };
}

export function isRectVisibleInViewport(
    rect: RectBox,
    viewportWidth: number,
    viewportHeight: number,
): boolean {
    return (
        rect.width > 0 &&
        rect.height > 0 &&
        rect.bottom > 0 &&
        rect.top < viewportHeight &&
        rect.right > 0 &&
        rect.left < viewportWidth
    );
}
