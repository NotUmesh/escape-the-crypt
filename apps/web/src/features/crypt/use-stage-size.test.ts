import { describe, expect, it } from 'vitest';
import { layoutSize } from './use-stage-size';

describe('layoutSize', () => {
  it('reports the layout size, not the size after the 2.2x station zoom transform', () => {
    const stage = document.createElement('div');
    Object.defineProperty(stage, 'offsetWidth', { value: 1280 });
    Object.defineProperty(stage, 'offsetHeight', { value: 720 });
    // What getBoundingClientRect returns mid-zoom: the transformed box.
    stage.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: 2816, bottom: 1584, width: 2816, height: 1584, toJSON: () => ({}) });
    stage.style.transform = 'scale(2.2)';
    expect(layoutSize(stage)).toEqual({ width: 1280, height: 720 });
  });
});
