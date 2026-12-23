// The student's own notes, one parcel for every file: { stamp, list }. They are kept in this computer only and apart from the data of IS: a new reading of IS or its deletion leaves them alone.
import { locked } from '../../core/store.js';
const area = () => window.chrome?.storage?.local, key = dok => 'notes:' + dok;
const read = async k => { const v = area() ? (await area().get(k))[k] : JSON.parse(localStorage.getItem(k) || 'null'); return v && Array.isArray(v.list) ? v : { stamp: '', list: [] }; };
const write = async (k, v) => { if (area()) await (v.list.length ? area().set({ [k]: v }) : area().remove(k)); else if (v.list.length) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); };
export const vault = dok => ({
  read: () => read(key(dok)),
  // only what was changed is written, on top of what is saved now: the same file may be open in two tabs. `changes`: [[id, record or null]]
  change: (changes, stamp) => locked('notes-' + dok, async () => { const v = await read(key(dok)), map = new Map(v.list.map(x => [x.id, x])); for (const [id, x] of changes) if (x) map.set(id, x); else map.delete(id); await write(key(dok), { stamp, list: [...map.values()] }); }),
  watch: fn => window.chrome?.storage?.onChanged?.addListener((c, where) => { if (where === 'local' && c[key(dok)]) fn(c[key(dok)].newValue?.list || []); }),
});
