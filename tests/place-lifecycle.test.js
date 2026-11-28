import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaceView } from '../src/place/place.js';
import { PLACES } from '../src/places.js';

function harness(t) {
  class Element extends EventTarget {
    constructor(){super();this.dataset={mapScope:'personal'};const classes=new Set();this.classList={contains:v=>classes.has(v),add:v=>classes.add(v),remove:v=>classes.delete(v),toggle(v,on){if(on)classes.add(v);else classes.delete(v);}};this.children=[];this.style={};this.hidden=false;}
    append(...children){this.children.push(...children);}
    setAttribute(){} remove(){} focus(){} after(){} getAnimations(){return [];} replaceChildren(){this.children=[];} getBoundingClientRect(){return{width:390};} getContext(){return null;} querySelector(selector){return ['#map-surface','.entry-voice','.entry-play','.entry-back'].includes(selector)?new Element():null;} querySelectorAll(){return [];}
  }
  const observers=[];
  const globals={document:Object.assign(new Element(),{head:new Element(),createElement:()=>new Element()}),
    MutationObserver:class {constructor(callback){this.callback=callback;observers.push(this);}observe(target,options){this.options=options;}disconnect(){this.options=null;}},
    fetch:async()=>({json:async()=>({features:[]})}),location:{search:''},matchMedia:()=>({matches:true}),window:{location:{search:''},matchMedia:()=>({matches:true})},requestAnimationFrame:()=>1,cancelAnimationFrame(){}};
  for(const [key,value] of Object.entries(globals)){const original=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{value,configurable:true});t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key]);}
  const handlers=new Map(),screen=new Element(),container=new Element();let zoom=12,loads=0,created=0,destroyed=0,resolve;
  const pending=new Promise(done=>{resolve=done;});
  const map={getZoom:()=>zoom,getContainer:()=>container,getCenter:()=>({lng:0,lat:0}),getPitch:()=>0,getBearing:()=>0,getPadding:()=>({}),stop(){},easeTo(){},jumpTo(){},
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


test('an unregistered city-precision photo opens the shared entry without loading or matching a building',async t=>{
  const h=harness(t);
  const memory={id:'team-photo-77-mutual-street',type:'photo',src:'/dinner.jpg',alt:'Dinner',locationPrecision:'city',
    location:{longitude:-79.3832,latitude:43.6532,placeName:'Toronto',context:'Exact location unconfirmed'},experienceDate:'2026-08-20'};
  assert.equal(h.view.selectMemory(memory),true);assert.equal(h.view.isOpen,true);
  assert.equal(h.counts.loads,0,'no invented geographic building is loaded');
  await Promise.resolve();h.view.close({restoreCamera:false});assert.equal(h.view.isOpen,false);h.view.destroy();
});

test('a registered Toronto photo still opens its geographic place and lazy building layer',async t=>{
  const h=harness(t);
  assert.equal(h.view.selectMemory({id:'photo',type:'photo',placeId:'pho-tien-thanh'}),true);
  assert.equal(h.view.isOpen,true);assert.equal(h.counts.loads,1);
  await h.finish();h.view.destroy();
});
