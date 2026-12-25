export type TooltipSide = 'top' | 'bottom' | 'right' | 'left';
type Rect = {left: number; top: number; right: number; bottom: number; width: number; height: number};

export function tooltipPosition(target: Rect, bubble: Pick<Rect, 'width' | 'height'>,
  viewport: {width: number; height: number}, preferred: TooltipSide) {
  const gap = 8, inset = 8;
  const positions = {
    top: {left: target.left + (target.width - bubble.width) / 2, top: target.top - bubble.height - gap},
    bottom: {left: target.left + (target.width - bubble.width) / 2, top: target.bottom + gap},
    right: {left: target.right + gap, top: target.top + (target.height - bubble.height) / 2},
    left: {left: target.left - bubble.width - gap, top: target.top + (target.height - bubble.height) / 2},
  };
  const opposite: Record<TooltipSide, TooltipSide> = {top:'bottom', bottom:'top', left:'right', right:'left'};
  const fits = (side: TooltipSide) => side === 'top' || side === 'bottom'
    ? positions[side].top >= inset && positions[side].top + bubble.height <= viewport.height - inset
    : positions[side].left >= inset && positions[side].left + bubble.width <= viewport.width - inset;
  const point = fits(preferred) ? positions[preferred] :
    fits(opposite[preferred]) ? positions[opposite[preferred]] : positions[preferred];
  return {
    left: Math.max(inset, Math.min(point.left, viewport.width - bubble.width - inset)),
    top: Math.max(inset, Math.min(point.top, viewport.height - bubble.height - inset)),
  };
}
