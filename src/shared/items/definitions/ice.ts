import { standsOn } from '../../simulation/carrying.ts';
import type { ItemDefinition } from '../Item.ts';
import { footprint } from '../placing.ts';

export const ice: ItemDefinition = {
  name: 'Ice',
  description: 'Hard to stop or turn on.',
  category: 'helper',
  size: { width: 3, height: 1 },
  rotations: 1,
  solids: () => [{ x: 0, y: 0, width: 3, height: 1 }],
  affect: (body, item) => (standsOn(body, footprint(item)) ? { ...body, slippery: true } : body),
};
