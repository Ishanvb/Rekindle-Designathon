import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaceView } from '../src/place/place.js';
import { PLACES } from '../src/places.js';

function harness(t) {
  class Element extends EventTarget {
    constructor(){super();this.dataset={mapScope:'personal'};this.classList={contains:()=>false};this.children=[];}
    append(...children){this.children.push(...children);}
    setAttribute(){} remove(){} querySelector(){return null;} querySelectorAll(){return [];}
  }
  const observers=[];
  const globals={document:Object.assign(new Element(),{head:new Element(),createElement:()=>new Element()}),
    MutationObserver:class {constructor(callback){this.callback=callback;observers.push(this);}observe(target,options){this.options=options;}disconnect(){this.options=null;}},
    fetch:async()=>({json:async()=>({features:[]})}),location:{search:''},matchMedia:()=>({matches:true})};
  for(const [key,value] of Object.entries(globals)){const original=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{value,configurable:true});t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key]);}
  const handlers=new Map(),screen=new Element(),container=new Element();let zoom=12,loads=0,created=0,destroyed=0,resolve;
  const pending=new Promise(done=>{resolve=done;});
  const map={getZoom:()=>zoom,getContainer:()=>container,getCenter:()=>({lng:0,lat:0}),getPitch:()=>0,getBearing:()=>0,getPadding:()=>({}),stop(){},easeTo(){},
    on(name,...args){if(!handlers.has(name))handlers.set(name,new Set());handlers.get(name).add(args.at(-1));},off(name,...args){handlers.get(name)?.delete(args.at(-1));}};
  const view=createPlaceView(screen,map,{loadBuildingLayer:()=>{loads++;return pending;}});
  const finish=async()=>{resolve({createBuildingLayer:()=>{created++;return{prepare:async()=>null,destroy:()=>destroyed++};}});await pending;await Promise.resolve();};
  return {view,observers,handlers,finish,get counts(){return{loads,created,destroyed};},zoom(value){zoom=value;for(const callback of handlers.get('zoom')||[])callback();}};
}

test('overview never loads buildings; crossing street zoom loads once and destroys once',async t=>{
  const h=harness(t);
  assert.equal(h.counts.loads,0);
  h.zoom(13.9);assert.equal(h.counts.loads,0);
  h.zoom(14);h.zoom(15);h.zoom(12);assert.equal(h.counts.loads,1);
  await h.finish();assert.equal(h.counts.created,1);
  h.view.destroy();await Promise.resolve();
  assert.equal(h.counts.destroyed,1);assert.equal(h.handlers.get('zoom').size,0);
});

test('teardown during lazy import never creates a map layer',async t=>{
  const h=harness(t);h.zoom(15);h.view.destroy();await h.finish();
  assert.deepEqual(h.counts,{loads:1,created:0,destroyed:0});
});

test('explicit building open loads below street zoom and scopes subtree observation to focus',async t=>{
  const h=harness(t);
  assert.equal(h.observers.filter(observer=>observer.options?.subtree).length,0);
  const opening=h.view.open(PLACES[0]);assert.equal(h.counts.loads,1);
  assert.equal(h.observers.filter(observer=>observer.options?.childList).length,1);
  await h.finish();await opening;h.view.close({restoreCamera:false});
  assert.equal(h.observers.filter(observer=>observer.options?.subtree).length,0);
  h.view.destroy();
});
