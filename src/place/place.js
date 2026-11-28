// Memory selection focuses the real geographic building, within the existing map.
import { PLACES } from '../places.js';
import { BUILDING_MIN_ZOOM, buildingCamera, featureContains } from '../building-placement.js';
export { featureContains } from '../building-placement.js';

export const placeCamera = buildingCamera;
export function placeForBuildings(features) {
  return PLACES.find(place => features.some(feature => featureContains(feature.geometry, [place.longitude, place.latitude]))) ?? null;
}

export function createPlaceView(screen, map, { getMemories = () => [], loadBuildingLayer = () => import('../building-layer.js') } = {}) {
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('../building-map.css',import.meta.url).href; document.head.append(css);
  const back = document.createElement('button'); back.type = 'button'; back.className = 'building-map-back glass'; back.hidden = true;
  back.setAttribute('aria-label','Back to previous map view'); back.innerHTML='<span class="icon icon-back" aria-hidden="true"></span>';
  const status=document.createElement('span');status.className='sr-only';status.setAttribute('role','status');screen.append(back,status);
  let current=null,restore=null,opener=null,disposed=false;
  let modelIds=new Set();
  fetch(new URL('../../assets/models/footprints.geojson',import.meta.url)).then(r=>r.json()).then(data=>{modelIds=new Set(data.features.map(f=>f.properties.placeId));}).catch(()=>{});
  let layerPromise=null;
  function ensureLayer(){
    if(disposed)return Promise.resolve(null);
    if(!layerPromise)layerPromise=loadBuildingLayer().then(({createBuildingLayer})=>disposed?null:createBuildingLayer(map,{onSelect:place=>open(place)})).catch(error=>{
      layerPromise=null;console.warn('Building layer unavailable:',error);return null;
    });
    return layerPromise;
  }
  // Globe and city-overview visits do not need Three.js or model processing.
  const loadAtStreetZoom=()=>{if(map.getZoom()>=BUILDING_MIN_ZOOM)void ensureLayer();};
  map.on('zoom',loadAtStreetZoom);loadAtStreetZoom();
  let focusedIds=new Set(),markedTiles=new Set();
  const focusedTiles=()=>{
    if(!current){for(const tile of markedTiles)tile.removeAttribute('data-model-focus');markedTiles.clear();return;}
    const next=new Set();
    for(const tile of screen.querySelectorAll('.placed-memory-pin')){
      const focused=focusedIds.has(tile.dataset.memoryId);
      if(tile.hasAttribute('data-model-focus')!==focused)tile.toggleAttribute('data-model-focus',focused);
      if(focused)next.add(tile);
    }
    markedTiles=next;
  };
  const tileObserver=new MutationObserver(focusedTiles);
  async function open(place,{animate=true}={}) {
    if(!PLACES.some(item=>item.id===place?.id)||screen.dataset.mapScope!=='personal'||screen.classList.contains('creation-open'))return false;
    if(!current){restore={center:map.getCenter(),zoom:map.getZoom(),pitch:map.getPitch(),bearing:map.getBearing(),padding:map.getPadding()};opener=document.activeElement;}
    current=place;screen.dataset.view='building';screen.dataset.focusedBuilding=place.id;back.hidden=false;
    focusedIds=new Set(getMemories().filter(memory=>memory.placeId===place.id).map(memory=>memory.id));
    focusedTiles();tileObserver.observe(screen,{childList:true,subtree:true});
    status.textContent=`Showing ${place.name} on the map.`;
    const motion=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    const layer=await ensureLayer();
    if(disposed||current?.id!==place.id)return false;
    if(!layer){status.textContent='Showing the original map.';return false;}
    const record=await layer.prepare(place);
    if(!record){
      status.textContent=`A verified building footprint for ${place.name} is not available. Showing the original map.`;
      map.stop();map.easeTo({...buildingCamera(place),duration:motion?1050:0,essential:false});return false;
    }
    if(disposed||current?.id!==place.id)return false;
    map.stop();map.easeTo({...buildingCamera(place,layer.placement(place)),duration:motion?1050:0,essential:false});
    focusedTiles();return true;
  }
  function close({restoreCamera=true}={}) {
    if(!current)return;
    current=null;delete screen.dataset.view;delete screen.dataset.focusedBuilding;back.hidden=true;status.textContent='';tileObserver.disconnect();focusedIds.clear();focusedTiles();
    if(restoreCamera&&restore){map.stop();map.easeTo({...restore,duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:650,essential:false});opener?.isConnected&&opener.focus({preventScroll:true});}
    restore=null;opener=null;
  }
  back.addEventListener('click',()=>close());
  const escape=event=>{if(event.key==='Escape'&&current){event.preventDefault();close();}};document.addEventListener('keydown',escape);
  const scopeChange=()=>close({restoreCamera:false});map.getContainer().addEventListener('map-scope-change',scopeChange);
  const timeline=screen.querySelector('#memory-timeline');
  const leave=()=>close({restoreCamera:false});
  for(const type of ['pointerdown','keydown','change'])timeline?.addEventListener(type,leave,{capture:true});
  const observer=new MutationObserver(()=>{if(current&&screen.classList.contains('creation-open'))leave();});
  observer.observe(screen,{attributes:true,attributeFilter:['class']});
  const onBuilding=event=>{if(current||screen.dataset.mapScope!=='personal'||screen.classList.contains('creation-open'))return;const place=placeForBuildings(event.features||[]);if(place)open(place);};
  map.on('click','buildings-3d',onBuilding);
  const params=new URLSearchParams(location.search);
  if(params.get('screen')==='place'){
    const place=PLACES.find(place=>place.id===(params.get('place')||'stc-waterloo'));
    if(place){if(map.isStyleLoaded())open(place,{animate:false});else map.once('style.load',()=>open(place,{animate:false}));}
  }
  return {
    open,close,
    selectMemory(memory){
      const place=PLACES.find(place=>place.id===memory?.placeId);
      if(!place||!modelIds.has(place.id)||screen.dataset.mapScope!=='personal'||screen.classList.contains('creation-open'))return false;
      open(place);return true;
    },
    get isOpen(){return Boolean(current);},
    destroy(){disposed=true;observer.disconnect();tileObserver.disconnect();map.off('zoom',loadAtStreetZoom);document.removeEventListener('keydown',escape);map.getContainer().removeEventListener('map-scope-change',scopeChange);
      for(const type of ['pointerdown','keydown','change'])timeline?.removeEventListener(type,leave,{capture:true});map.off('click','buildings-3d',onBuilding);layerPromise?.then(layer=>layer?.destroy());current=null;focusedTiles();back.remove();status.remove();css.remove();},
  };
}
