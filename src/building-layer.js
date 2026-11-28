// Real geographic meshes in MapLibre's own WebGL context and depth buffer.
// Its public projection shader handles both globe and Mercator at tile precision.
import { Box3, Matrix3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PLACES } from './places.js';
import { createBuildingRefresh } from './building-refresh.js';
import { polygons,polygonKey,splitBuildingFeature } from './building-context.js';
import { BUILDING_MIN_ZOOM, BUILDING_PROFILES, mercator, metreScale, placementFor, featureContains, nightAmount } from './building-placement.js';

const ID = 'rekindle-building-models';
const CONTEXT='rekindle-building-context';
const UNIFORMS = ['u_projection_fallback_matrix','u_projection_matrix','u_projection_tile_mercator_coords','u_projection_clipping_plane',
  'u_projection_tile_origin','u_projection_tile_origin_position','u_projection_transition','u_color','u_emission','u_night','u_light','u_height','u_glass','u_glow'];

export function createBuildingLayer(map, { onSelect = () => {} } = {}) {
  const container=map.getContainer(), loader=new GLTFLoader(), records=new Map(), shaders=new Map(), anchors=new Map();
  const footprints=fetch(new URL('../assets/models/footprints.geojson',import.meta.url)).then(r=>{if(!r.ok)throw new Error('Building footprint cache is missing');return r.json();});
  footprints.then(collection=>{for(const feature of collection.features)anchors.set(feature.properties.placeId,feature.properties.anchor);loadNearby();}).catch(()=>{});
  let context=null, disposed=false, filterKey='', lastDrawn=[],baseFilter=null,contextKey='',darkMap=true,lastVisible='';
  let footprintVersion=0,cachedVersion=-1,targets=[],keys=new Set();
  const refresh=createBuildingRefresh(syncFootprints);
  const showModels=value=>{if(value!==lastVisible){lastVisible=value;container.dataset.buildingModelsVisible=value;}};
  const status = () => {
    container.dataset.buildingModelsLoaded=[...records.values()].filter(r=>r.scene).map(r=>r.place.id).join(',');
    container.dataset.buildingModelsFailed=[...records.values()].filter(r=>r.failed).map(r=>r.place.id).join(',');
    container.dataset.buildingModelsUnmatched=[...records.values()].filter(r=>r.unmatched).map(r=>r.place.id).join(',');
  };
  function program(gl, description) {
    if (shaders.has(description.variantName)) return shaders.get(description.variantName);
    const vertex=`#version 300 es
      ${description.vertexShaderPrelude}
      ${description.define}
      layout(location=0) in vec3 a_pos;
      layout(location=1) in vec3 a_normal;
      layout(location=2) in vec2 a_uv;
      out vec3 v_normal; out float v_height; out vec2 v_uv;
      void main(){gl_Position=projectTileFor3D(a_pos.xy,a_pos.z);gl_Position.z-=gl_Position.w*0.0000004;v_normal=a_normal;v_height=a_pos.z;v_uv=a_uv;}`;
    const fragment=`#version 300 es
      precision highp float;
      uniform vec3 u_color; uniform vec3 u_emission; uniform vec3 u_light;
      uniform float u_night; uniform float u_height; uniform float u_glass; uniform float u_glow;
      in vec3 v_normal; in float v_height; in vec2 v_uv; out vec4 fragColor;
      vec3 srgb(vec3 c){return mix(12.92*c,1.055*pow(max(c,vec3(0.0)),vec3(1.0/2.4))-.055,step(vec3(.0031308),c));}
      void main(){
        if(u_glow>0.0){
          vec2 d=abs(v_uv-.5)*2.0;
          float falloff=pow(max(0.0,1.0-max(d.x,d.y)),2.0);
          fragColor=vec4(srgb(u_emission),falloff*.16*u_night*u_night);return;
        }
        vec3 n=normalize(v_normal);
        float diffuse=max(dot(n,normalize(u_light)),0.0);
        float fill=max(dot(n,normalize(vec3(.8,-.4,.6))),0.0);
        float ao=mix(.64,1.0,smoothstep(0.0,max(u_height*.55,1.0),v_height));
        vec3 tint=mix(vec3(1.0),vec3(.65,.76,.96),u_night*.65);
        vec3 color=u_color*tint*(mix(.48,.24,u_night)+diffuse*.9+fill*.12)*ao;
        float reflection=pow(max(dot(n,normalize(vec3(-.6,.8,.4))),0.0),8.0);
        color+=u_glass*reflection*vec3(.12,.19,.25)*(1.0-u_night*.5);
        // Apertures are real emissive mesh surfaces; opaque mullions stay dark.
        float edge=smoothstep(0.0,.14,min(min(v_uv.x,1.0-v_uv.x),min(v_uv.y,1.0-v_uv.y)));
        float room=u_glass>0.0?mix(.48,1.0,edge)*mix(1.0,.72,v_uv.y):1.0;
        color+=u_emission*mix(.025,1.65,u_night)*room;
        color=vec3(1.0)-exp(-color);
        fragColor=vec4(srgb(color),1.0);
      }`;
    const compile=(type,source)=>{const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));return shader;};
    const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment),p=gl.createProgram();
    gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
    const entry={program:p,uniforms:Object.fromEntries(UNIFORMS.map(name=>[name,gl.getUniformLocation(p,name)]))};
    shaders.set(description.variantName,entry);return entry;
  }
  function deleteBuffers(record) {
    if(context)for(const piece of record.pieces||[]){context.deleteBuffer(piece.position);context.deleteBuffer(piece.normal);context.deleteBuffer(piece.uv);context.deleteBuffer(piece.indices);context.deleteVertexArray(piece.vao);}
    record.pieces=[];
  }
  function upload(record) {
    if(!context||!record.scene)return;
    deleteBuffers(record);
    const gl=context,p=record.placement,bounds=new Box3().setFromObject(record.scene),size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3());
    const geographic=record.scene.userData.exactSourceFootprint;
    const sx=geographic?1:p.width/size.x,sy=geographic?1:p.height/size.y,sz=geographic?1:p.depth/size.z,angle=(geographic?0:p.bearing)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    const origin=mercator(p.center),scale=metreScale(p.center[1]),z=16,count=2**z;
    const tile={x:Math.floor(origin[0]*count),y:Math.floor(origin[1]*count),z};record.tile=tile;
    record.scene.updateMatrixWorld(true);
    record.scene.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const geo=mesh.geometry,position=geo.getAttribute('position'),normal=geo.getAttribute('normal'),normalMatrix=new Matrix3().getNormalMatrix(mesh.matrixWorld);
      const positions=new Float32Array(position.count*3),normals=new Float32Array(position.count*3),v=new Vector3(),n=new Vector3();
      for(let i=0;i<position.count;i++){
        v.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
        const x=(v.x-(geographic?0:center.x))*sx,south=(v.z-(geographic?0:center.z))*sz,up=(v.y-(geographic?0:bounds.min.y))*sy;
        const east=x*c+south*s,y=-x*s+south*c;
        positions[i*3]=(origin[0]+east*scale)*count*8192-tile.x*8192;
        positions[i*3+1]=(origin[1]+y*scale)*count*8192-tile.y*8192;
        positions[i*3+2]=up;
        n.fromBufferAttribute(normal,i).applyMatrix3(normalMatrix);n.set(n.x/sx,n.y/sy,n.z/sz).normalize();
        normals[i*3]=n.x*c+n.z*s;normals[i*3+1]=n.x*s-n.z*c;normals[i*3+2]=n.y;
      }
      const vao=gl.createVertexArray();gl.bindVertexArray(vao);
      const buffer=(data,target)=>{const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;};
      const pos=buffer(positions,gl.ARRAY_BUFFER);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
      const norm=buffer(normals,gl.ARRAY_BUFFER);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,0,0);
      const uv=buffer(geo.getAttribute('uv')?.array||new Float32Array(position.count*2),gl.ARRAY_BUFFER);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.FLOAT,false,0,0);
      const index=geo.index?.array||null,indices=index?buffer(index,gl.ELEMENT_ARRAY_BUFFER):null;
      const mat=mesh.material;
      record.pieces.push({vao,position:pos,normal:norm,uv,indices,count:index?.length||position.count,type:index instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,
        color:mat.color.toArray(),emission:mat.emissive.clone().multiplyScalar(mat.emissiveIntensity??1).toArray(),glass:/window|glass/.test(mat.name)?1:0,glow:mat.name.endsWith('-glow')});
    });
    record.pieces.sort((a,b)=>Number(a.glow)-Number(b.glow));
    gl.bindVertexArray(null);
  }
  function syncFootprints() {
    if(disposed||!map.getSource('openmaptiles')||map.getZoom()<BUILDING_MIN_ZOOM)return;
    let changed=false;
    if(cachedVersion!==footprintVersion){
      const placements=[...records.values()].filter(r=>r.scene).map(r=>r.placement);
      targets=placements.flatMap(p=>[p.feature,...(p.feature?.properties.parts||[])].filter(Boolean));
      keys=new Set(targets.flatMap(f=>polygons(f.geometry).map(polygonKey)));cachedVersion=footprintVersion;
    }
    if(!targets.length)return;
    const sourceFeatures=map.querySourceFeatures('openmaptiles',{sourceLayer:'building'});
    const splits=sourceFeatures.map(feature=>({original:feature,...splitBuildingFeature(feature,keys,targets)}));
    const ids=[...new Set(splits.filter(row=>row.removed&&row.original.id!==undefined).map(row=>row.original.id))].sort((a,b)=>a-b);
    const key=JSON.stringify(ids);
    const rest={type:'FeatureCollection',features:splits.filter(row=>ids.includes(row.original.id)&&row.feature).map(row=>row.feature)};
    const restKey=JSON.stringify(rest);
    container.dataset.buildingPolygonsReplaced=String(splits.reduce((sum,row)=>sum+row.removed,0));
    container.dataset.buildingContextFeatures=String(rest.features.length);
    container.dataset.buildingNativeGroups=ids.join(',');
    if(key!==filterKey&&map.getLayer('buildings-3d')){
      filterKey=key;
      const keep=['!', ['in',['id'],['literal',ids]]];
      map.setFilter('buildings-3d',ids.length?(baseFilter?['all',baseFilter,keep]:keep):baseFilter);changed=true;
    }
    if(restKey!==contextKey&&map.getSource(CONTEXT)){contextKey=restKey;map.getSource(CONTEXT).setData(rest);changed=true;}
    if(changed)map.triggerRepaint();
  }
  function ensure(place) {
    let record=records.get(place.id);
    if(record)return record.promise;
    record={place,placement:placementFor(place),scene:null,pieces:[],dirty:true,failed:false};records.set(place.id,record);
    record.promise=footprints.then(async collection=>{
      if(disposed)return null;
      const feature=collection.features.find(feature=>feature.properties.placeId===place.id);
      if(!feature){record.unmatched=true;status();return null;}
      record.placement=placementFor(place,feature);
      const gltf=await loader.loadAsync(new URL(`../assets/models/${place.id}.glb`,import.meta.url).href);
      if(disposed){disposeScene(gltf.scene);return null;}
      record.scene=gltf.scene;record.scene.userData.exactSourceFootprint=true;footprintVersion++;
      refresh.schedule();status();map.triggerRepaint();return record;
    }).catch(error=>{record.failed=true;status();console.warn(`Building ${place.id} unavailable:`,error);return null;});
    return record.promise;
  }
  function loadNearby() {
    if(disposed)return;
    if(map.getZoom()<BUILDING_MIN_ZOOM){
      if(filterKey&&filterKey!=='[]'&&map.getLayer('buildings-3d')){map.setFilter('buildings-3d',baseFilter);filterKey='';contextKey='';container.dataset.buildingNativeGroups='';container.dataset.buildingPolygonsReplaced='0';container.dataset.buildingContextFeatures='0';map.getSource(CONTEXT)?.setData({type:'FeatureCollection',features:[]});}
      return;
    }
    const {clientWidth:w,clientHeight:h}=container;
    for(const place of PLACES){const point=map.project(anchors.get(place.id)||[place.longitude,place.latitude]);if(point.x> -250&&point.x<w+250&&point.y> -250&&point.y<h+250)ensure(place);}
  }
  const layer={id:ID,type:'custom',renderingMode:'3d',
    onAdd(_,gl){context=gl;for(const record of records.values())record.dirty=true;},
    render(gl,args){
      lastDrawn=[];
      if(disposed||map.getZoom()<BUILDING_MIN_ZOOM){showModels('');return;}
      const {program:p,uniforms:u}=program(gl,args.shaderData);gl.useProgram(p);
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.STENCIL_TEST);gl.disable(gl.BLEND);
      const light=map.getLight()?.position||[1,315,35],azimuth=light[1]*Math.PI/180,polar=light[2]*Math.PI/180;
      gl.uniform3f(u.u_light,Math.sin(azimuth)*Math.sin(polar),Math.cos(azimuth)*Math.sin(polar),Math.cos(polar));
      const sun={longitude:Number(container.dataset.sunLongitude),latitude:Number(container.dataset.sunLatitude)};
      const {clientWidth:w,clientHeight:h}=container;
      for(const record of records.values()){
        if(!record.scene)continue;
        const point=map.project(record.placement.center);if(point.x< -450||point.x>w+450||point.y< -450||point.y>h+450)continue;
        if(record.dirty){upload(record);record.dirty=false;gl.useProgram(p);}
        const projection=args.getProjectionData({tileID:{wrap:0,canonical:record.tile},applyGlobeMatrix:true});
        gl.uniformMatrix4fv(u.u_projection_fallback_matrix,false,projection.fallbackMatrix);gl.uniformMatrix4fv(u.u_projection_matrix,false,projection.mainMatrix);
        gl.uniform4fv(u.u_projection_tile_mercator_coords,projection.tileMercatorCoords);gl.uniform4fv(u.u_projection_clipping_plane,projection.clippingPlane);
        gl.uniform4fv(u.u_projection_tile_origin,projection.tileOrigin);gl.uniform2fv(u.u_projection_tile_origin_position,projection.tileOriginPosition);gl.uniform1f(u.u_projection_transition,projection.projectionTransition);
        const night=nightAmount(sun,record.placement.center,darkMap);gl.uniform1f(u.u_night,night);gl.uniform1f(u.u_height,record.placement.height);
        for(const piece of record.pieces){
          if(piece.glow){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);}else{gl.disable(gl.BLEND);gl.depthMask(true);}gl.uniform1f(u.u_glow,piece.glow?1:0);
          gl.bindVertexArray(piece.vao);gl.uniform3fv(u.u_color,piece.color);gl.uniform3fv(u.u_emission,piece.emission);gl.uniform1f(u.u_glass,piece.glass);
          if(piece.indices)gl.drawElements(gl.TRIANGLES,piece.count,piece.type,0);else gl.drawArrays(gl.TRIANGLES,0,piece.count);
        }
        lastDrawn.push(record.place.id);
      }
      gl.disable(gl.BLEND);gl.depthMask(true);gl.bindVertexArray(null);showModels(lastDrawn.join(','));
    },
    onRemove(_,gl){for(const record of records.values())deleteBuffers(record);for(const shader of shaders.values())gl.deleteProgram(shader.program);shaders.clear();context=null;},
  };
  function mount(){
    if(disposed||map.getLayer(ID))return;
    filterKey='';contextKey='';baseFilter=map.getFilter('buildings-3d')||null;
    const style=map.getStyle();darkMap=/night|dark/i.test(style.name||'');
    if(!map.getSource(CONTEXT))map.addSource(CONTEXT,{type:'geojson',data:{type:'FeatureCollection',features:[]},tolerance:0,maxzoom:16});
    if(!map.getLayer(CONTEXT)){
      const native=style.layers.find(layer=>layer.id==='buildings-3d');
      const copy={...native,id:CONTEXT,source:CONTEXT};delete copy['source-layer'];
      const next=style.layers[style.layers.findIndex(layer=>layer.id==='buildings-3d')+1]?.id;
      map.addLayer(copy,next);
    }
    const firstLabel=style.layers.find(layer=>layer.type==='symbol')?.id;
    map.addLayer(layer,firstLabel);loadNearby();refresh.schedule();
  }
  function pick(event){
    if(map.getZoom()<BUILDING_MIN_ZOOM)return;
    const place=lastDrawn.map(id=>records.get(id)).find(record=>record.placement.feature&&featureContains(record.placement.feature.geometry,[event.lngLat.lng,event.lngLat.lat]));
    if(place)onSelect(place.place);
  }
  const idle=()=>{mount();refresh.schedule();};
  const settled=()=>{loadNearby();refresh.schedule();};
  // Other map animations may keep idle from firing. Refresh when native tiles
  // arrive, so their old extrusions cannot cover a replacement mesh.
  const sourceData=event=>{if(event.sourceId==='openmaptiles'&&(!event.sourceDataType||event.sourceDataType==='content')&&map.getLayer(ID))refresh.schedule();};
  // Restore native extrusions as soon as custom meshes cross their zoom cutoff.
  const zoom=()=>{if(map.getZoom()<BUILDING_MIN_ZOOM)loadNearby();};
  if(map.getLayer('buildings-3d'))mount();map.on('style.load',mount);map.on('load',mount);map.on('moveend',settled);map.on('sourcedata',sourceData);map.on('zoom',zoom);map.on('idle',idle);map.on('click',pick);
  function disposeScene(scene){scene.traverse(mesh=>{if(mesh.isMesh){mesh.geometry.dispose();mesh.material.dispose();}});}
  return {
    prepare:ensure,
    has:id=>Boolean(BUILDING_PROFILES[id])&&!records.get(id)?.failed,
    placement:place=>records.get(place.id)?.placement||placementFor(place),
    destroy(){disposed=true;refresh.destroy();map.off('style.load',mount);map.off('load',mount);map.off('moveend',settled);map.off('sourcedata',sourceData);map.off('zoom',zoom);map.off('idle',idle);map.off('click',pick);
      if(map.getLayer(ID))map.removeLayer(ID);
      if(map.getLayer(CONTEXT))map.removeLayer(CONTEXT);if(map.getSource(CONTEXT))map.removeSource(CONTEXT);
      if(map.getLayer('buildings-3d'))map.setFilter('buildings-3d',baseFilter);
      for(const record of records.values())if(record.scene)disposeScene(record.scene);records.clear();},
  };
}
