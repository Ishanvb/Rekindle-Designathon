import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingRefresh } from '../src/building-refresh.js';

function harness(run) {
  let id=0,calls=0;
  const frames=new Map();
  const refresh=createBuildingRefresh(()=>{calls++;run?.(refresh);},{
    requestFrame:callback=>{frames.set(++id,callback);return id;},cancelFrame:key=>frames.delete(key),
  });
  return {refresh,frames,calls:()=>calls,step(){const pending=[...frames.values()];frames.clear();for(const callback of pending)callback();}};
}

test('tile, moveend and idle bursts produce one footprint pass per frame and no idle loop',()=>{
  const h=harness();
  for(let i=0;i<100;i++)h.refresh.schedule();
  assert.equal(h.frames.size,1);assert.equal(h.calls(),0);
  h.step();assert.equal(h.calls(),1);assert.equal(h.frames.size,0);
  h.step();assert.equal(h.calls(),1);
  h.refresh.schedule();h.step();assert.equal(h.calls(),2,'later tile changes still refresh');
  h.refresh.destroy();
});

test('notifications fired by source replacement never recursively enter the footprint pass',()=>{
  let inside=false,maxDepth=0,depth=0;
  const h=harness(refresh=>{
    assert.equal(inside,false);inside=true;maxDepth=Math.max(maxDepth,++depth);
    if(h.calls()===1)for(let i=0;i<10;i++)refresh.schedule();
    depth--;inside=false;
  });
  h.refresh.schedule();h.step();
  assert.equal(h.calls(),1);assert.equal(h.frames.size,1);
  h.step();assert.equal(h.calls(),2);assert.equal(h.frames.size,0);assert.equal(maxDepth,1);
  h.refresh.destroy();
});

test('destroy cancels pending queries and ignores subsequent source notifications',()=>{
  const h=harness();h.refresh.schedule();h.refresh.destroy();h.refresh.schedule();h.step();
  assert.equal(h.calls(),0);assert.equal(h.frames.size,0);
});

test('a failed query releases the reentrancy guard for a later valid refresh',()=>{
  const h=harness(()=>{if(h.calls()===1)throw new Error('source reset');});
  h.refresh.schedule();assert.throws(()=>h.step(),/source reset/);
  h.refresh.schedule();h.step();assert.equal(h.calls(),2);assert.equal(h.frames.size,0);
  h.refresh.destroy();
});
