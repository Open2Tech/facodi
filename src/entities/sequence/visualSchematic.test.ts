import { describe, expect, it } from 'vitest';
import { parseVisualSchematic } from './visualSchematic';

const valid = { version: 1, kind: 'schematic', title: 'Vetores', caption: 'Soma geométrica', shapes: [
  {type: 'line', coords: [20,180,120,80], arrow: true, tone: 'accent'},
  {type: 'polygon', coords: [20,180,120,80,180,180], filled: true},
  {type: 'ellipse', coords: [160,110,40,30]},
  {type: 'label', coords: [160,20], text: 'u + v'}
] };
describe('visual schematics', () => {
  it('parses bounded primitives and text', () => {
    const item = parseVisualSchematic(valid);
    expect(item?.shapes).toHaveLength(4);
    expect(item?.shapes[0]).toMatchObject({type: 'line', arrow: true, tone: 'accent'});
  });
  it('rejects malformed, unsupported and out-of-bounds primitives', () => {
    for (const shape of [{type:'path',coords:[0,0]}, {type:'line',coords:[0,0,321,200]},
      {type:'ellipse',coords:[10,10,11,2]}, {type:'ellipse',coords:[100,100,0,10]},
      {type:'polygon',coords:[0,0,1,1,2]}, {type:'label',coords:[1,2],text:''},
      {type:'line',coords:[0,0,NaN,1]}, {type:'line',coords:[0,0,'1',1]}]) {
      expect(parseVisualSchematic({...valid,shapes:[shape]})).toBeNull();
    }
    expect(parseVisualSchematic({...valid,caption:''})).toBeNull();
    expect(parseVisualSchematic({...valid,shapes:Array(61).fill(valid.shapes[0])})).toBeNull();
  });
});
