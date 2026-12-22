// What people look like. Relatives share the kit and the skin, everyone has their own hair and shoes.
const SKIN = ['#f0c4a4', '#e6b08a', '#d59a70', '#b97a50', '#8f5a38', '#643c26', '#4a2c1d'];
const HAIR = ['#17120f', '#2a1a12', '#4a2d1a', '#7a4a24', '#b98a4a', '#d9b877', '#8a3a1c', '#8d8a86'];
const KIT = [['#d8352a', '#f4f1ea', '#20242c'], ['#1f5fbf', '#f2c230', '#16233f'], ['#f0ede4', '#c8321f', '#b52a1c'], ['#127a55', '#f4f1ea', '#0f3d2e'], ['#f2b61f', '#1d2a57', '#1d2a57'], ['#20222a', '#e8632a', '#20222a'],
  ['#7a2f8f', '#f1d9f4', '#2b1836'], ['#e8632a', '#f7f3ea', '#3a2419'], ['#2aa3b8', '#0f2d3a', '#0f2d3a'], ['#a3182f', '#e9c46a', '#3a0d16'], ['#5e7d2b', '#f0e7c8', '#2c3a17'], ['#e77fa3', '#40202e', '#40202e']];
const SHOES = ['#f4f4f2', '#e63f2b', '#c8e03a', '#1b1d22', '#2a7de1', '#ff8a2a'], IRIS = ['#5a3a1e', '#3d2614', '#4f6d8a', '#5f7a4a', '#7a5a2c'];
const part = v => v - Math.floor(v), from = (list, v) => list[Math.floor(part(v) * list.length)];
export const STYLES = ['bald', 'short', 'short', 'curly', 'tail', 'bun', 'bob', 'crest'];
export function lookOf(family, id = family, box = false) {
  const [shirt, trim, shorts] = KIT[(family * 5) % KIT.length];
  return { skin: SKIN[(family * 3 + (part(id * 0.618) > 0.8 ? 1 : 0)) % SKIN.length], shirt, trim, shorts, shoes: from(SHOES, id * 0.7548), hair: from(HAIR, id * 0.5698 + family * 0.31), style: from(STYLES, id * 0.3819), iris: from(IRIS, id * 0.245), beard: part(id * 0.433) > 0.72 ? 1 : 0, sleeve: part(family * 0.618) > 0.5 ? 1 : 0, seed: part(id * 0.913), box, glove: '#c4231d' };
}
