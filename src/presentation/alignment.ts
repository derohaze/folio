import {SLIDE_HEIGHT, SLIDE_WIDTH, type DeckElement} from './deck';

type Box = {x:number; y:number; w:number; h:number};
/** Snap a moving element to slide and neighboring element edges or centers. */
export function snapBox(box: Box, others: Pick<DeckElement,'x'|'y'|'w'|'h'>[], threshold = .08) {
  const targetsX = [0,SLIDE_WIDTH/2,SLIDE_WIDTH, ...others.flatMap(e => [e.x,e.x+e.w/2,e.x+e.w])];
  const targetsY = [0,SLIDE_HEIGHT/2,SLIDE_HEIGHT, ...others.flatMap(e => [e.y,e.y+e.h/2,e.y+e.h])];
  function nearest(anchors:number[], targets:number[]) {
    let delta = 0, guide: number | null = null, distance = threshold + Number.EPSILON;
    for (const target of targets) for (const anchor of anchors) {
      const shift = target-anchor;
      if (Math.abs(shift) < distance) { distance = Math.abs(shift); delta = shift; guide = target; }
    }
    return {delta,guide};
  }
  const x = nearest([box.x,box.x+box.w/2,box.x+box.w],targetsX);
  const y = nearest([box.y,box.y+box.h/2,box.y+box.h],targetsY);
  const nx = box.x+x.delta, ny = box.y+y.delta;
  const validX = nx >= 0 && nx+box.w <= SLIDE_WIDTH;
  const validY = ny >= 0 && ny+box.h <= SLIDE_HEIGHT;
  return {box:{...box,x:validX ? nx : box.x,y:validY ? ny : box.y},
    guideX:validX ? x.guide : null,guideY:validY ? y.guide : null};
}
