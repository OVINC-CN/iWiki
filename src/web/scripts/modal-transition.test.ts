import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    computeModalCenterTransitionFrame,
    computeModalTransitionFrame,
    isRectVisibleInViewport,
    type RectBox,
} from '../src/utils/modalTransition.ts';

function rect(box: { left: number; top: number; width: number; height: number }): RectBox {
    return {
        ...box,
        right: box.left + box.width,
        bottom: box.top + box.height,
    };
}

function parseClipInset(clipPath: string) {
    const match = clipPath.match(
        /^inset\(([\d.]+)px ([\d.]+)px ([\d.]+)px ([\d.]+)px round ([\d.]+)px\)$/,
    );
    assert.ok(match, `unexpected clipPath format: ${clipPath}`);
    return {
        top: Number(match[1]),
        right: Number(match[2]),
        bottom: Number(match[3]),
        left: Number(match[4]),
        radius: Number(match[5]),
    };
}

test('transition frame aligns modal title origin with clicked list item title', () => {
    const sourceItemRect = rect({ left: 120, top: 320, width: 520, height: 128 });
    const sourceTitleRect = rect({ left: 120, top: 362, width: 400, height: 26 });
    const targetModalRect = rect({ left: 280, top: 60, width: 880, height: 820 });
    const targetTitleOffset = { left: 36, top: 108 };

    const frame = computeModalTransitionFrame({
        sourceItemRect,
        sourceTitleRect,
        targetModalRect,
        targetTitleOffset,
        sourceTitleFontSize: 17,
        targetTitleFontSize: 24,
    });

    // 以弹窗左上角为原点变换后，弹窗内标题左上角应与源标题左上角精确重合。
    const transformedTitleLeft =
        targetModalRect.left + frame.x + targetTitleOffset.left * frame.scale;
    const transformedTitleTop =
        targetModalRect.top + frame.y + targetTitleOffset.top * frame.scale;

    assert.ok(Math.abs(transformedTitleLeft - sourceTitleRect.left) < 0.1);
    assert.ok(Math.abs(transformedTitleTop - sourceTitleRect.top) < 0.1);
    assert.ok(frame.scale >= 0.55 && frame.scale <= 0.92);

    const inset = parseClipInset(frame.clipPath);
    assert.ok(inset.top >= 0 && inset.right >= 0 && inset.bottom >= 0 && inset.left >= 0);
    assert.ok(inset.top + inset.bottom < targetModalRect.height);
    assert.ok(inset.left + inset.right < targetModalRect.width);
    assert.ok(inset.radius > 0);
});

test('transition frame keeps valid clip-path bounds across edge and narrow mobile layouts', () => {
    const cases = [
        // 右侧栏靠近视口底部的条目
        {
            sourceItemRect: rect({ left: 780, top: 740, width: 480, height: 110 }),
            sourceTitleRect: rect({ left: 780, top: 780, width: 360, height: 24 }),
            targetModalRect: rect({ left: 280, top: 50, width: 880, height: 820 }),
            targetTitleOffset: { left: 36, top: 108 },
            sourceTitleFontSize: 17,
            targetTitleFontSize: 24,
        },
        // 移动端窄屏视口
        {
            sourceItemRect: rect({ left: 20, top: 120, width: 335, height: 118 }),
            sourceTitleRect: rect({ left: 20, top: 156, width: 220, height: 22 }),
            targetModalRect: rect({ left: 8, top: 24, width: 359, height: 680 }),
            targetTitleOffset: { left: 20, top: 96 },
            sourceTitleFontSize: 16,
            targetTitleFontSize: 20,
        },
        // 极端小字号与贴顶点击项
        {
            sourceItemRect: rect({ left: 16, top: -20, width: 200, height: 40 }),
            sourceTitleRect: rect({ left: 16, top: 4, width: 180, height: 16 }),
            targetModalRect: rect({ left: 100, top: 40, width: 800, height: 760 }),
            targetTitleOffset: { left: 36, top: 100 },
            sourceTitleFontSize: 10,
            targetTitleFontSize: 32,
        },
    ];

    for (const params of cases) {
        const frame = computeModalTransitionFrame(params);
        const inset = parseClipInset(frame.clipPath);
        assert.ok(frame.scale >= 0.55 && frame.scale <= 0.92);
        assert.ok(inset.top >= 0 && inset.bottom >= 0 && inset.left >= 0 && inset.right >= 0);
        assert.ok(inset.top + inset.bottom <= params.targetModalRect.height - 24);
        assert.ok(inset.left + inset.right <= params.targetModalRect.width - 24);
    }
});

test('center fallback transition frame aligns modal center with source item center', () => {
    const sourceItemRect = rect({ left: 120, top: 420, width: 520, height: 120 });
    const targetModalRect = rect({ left: 280, top: 60, width: 880, height: 820 });

    const frame = computeModalCenterTransitionFrame(sourceItemRect, targetModalRect);
    const transformedCenterX = targetModalRect.left + frame.x + (targetModalRect.width * frame.scale) / 2;
    const transformedCenterY = targetModalRect.top + frame.y + (targetModalRect.height * frame.scale) / 2;

    assert.ok(Math.abs(transformedCenterX - (sourceItemRect.left + sourceItemRect.width / 2)) < 0.1);
    assert.ok(Math.abs(transformedCenterY - (sourceItemRect.top + sourceItemRect.height / 2)) < 0.1);

    const inset = parseClipInset(frame.clipPath);
    assert.ok(inset.top >= 0 && inset.bottom >= 0 && inset.left >= 0 && inset.right >= 0);
    assert.ok(inset.top + inset.bottom <= targetModalRect.height - 24);
    assert.ok(inset.left + inset.right <= targetModalRect.width - 24);
});

test('isRectVisibleInViewport detects visible, partially visible and offscreen items', () => {
    assert.equal(isRectVisibleInViewport(rect({ left: 100, top: 100, width: 400, height: 120 }), 1440, 900), true);
    assert.equal(isRectVisibleInViewport(rect({ left: 100, top: -40, width: 400, height: 120 }), 1440, 900), true);
    assert.equal(isRectVisibleInViewport(rect({ left: 100, top: -150, width: 400, height: 120 }), 1440, 900), false);
    assert.equal(isRectVisibleInViewport(rect({ left: 100, top: 920, width: 400, height: 120 }), 1440, 900), false);
    assert.equal(isRectVisibleInViewport(rect({ left: 0, top: 100, width: 0, height: 120 }), 1440, 900), false);
});
