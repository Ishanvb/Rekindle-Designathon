// The source polygon is the building, not a bounding-box approximation.
// Architecture references affect facade treatment, never geographic dimensions.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { mercator, metreScale, featureContains, geographic } from './building-placement.js';

export const FACADE_MATERIALS = Object.freeze({
  'pho-tien-thanh': { wall:'#9d8268',roof:'#53585a',frame:'#aeaaa0',glass:'#263a41',sign:'#9f302e',frontage:'PHO TIEN THANH',front:90 },
  'biidaasige-park': { wall:'#ddd9c8',roof:'#d5d1bf',frame:'#858778',glass:'#414c43' },
  'basecamp-bloor-west': { wall:'#b8b39c',roof:'#505356',frame:'#3b4344',glass:'#263d47',sign:'#333e44',frontage:'BASECAMP',sparse:true },
  'glen-baillie': { wall:'#8b5748',roof:'#4e5356',frame:'#b7b3a8',glass:'#2b424d' },
  '77-mutual-street': { wall:'#727f88',roof:'#69727a',frame:'#c2c6c7',glass:'#2c465b',curtain:true,floors:36 },
  'stc-waterloo': { wall:'#a5a8a6',roof:'#70767a',frame:'#b5b8b5',glass:'#334c61',curtain:true,core:'#9c846c' },
  'kinton-ramen-waterloo': { wall:'#956b52',roof:'#565857',frame:'#d0cec6',glass:'#253a43',sign:'#3b4141',frontage:'KINTON RAMEN',front:90 },
  'princess-cinemas': { wall:'#b2a994',roof:'#4c5354',frame:'#e1d9c4',glass:'#243a46',sign:'#d5cfbe',frontage:'PRINCESS',sparse:true },
  'sagrada-familia': { wall:'#b5aa94',roof:'#aaa594',frame:'#c3bbaa',glass:'#405253',gothic:true },
  'nevermind-pub': { wall:'#a89c88',roof:'#6b6964',frame:'#383a36',glass:'#253339',sign:'#282b2b',frontage:'NEVERMIND' },
  'encants-flea-market': { wall:'#93938b',roof:'#b1a58c',frame:'#777a75',glass:'#455756',canopy:true },
  'quadriga-aurora': { wall:'#c4b8a0',roof:'#bfae8d',frame:'#9b865c',glass:'#364b4d' },
  'dlf-emporio': { wall:'#d4cbb8',roof:'#a19b90',frame:'#b5a47b',glass:'#3c4749',sign:'#b1a076',frontage:'DLF EMPORIO',bays:true,floors:1 },
  'palm-green': { wall:'#c4b296',roof:'#857465',frame:'#ded3bd',glass:'#3c4b4c',sign:'#ad9563',frontage:'PALM GREEN' },
  'gola-sizzlers': { wall:'#d1cdc2',roof:'#545759',frame:'#2c3337',glass:'#2b3b46',sign:'#28486a',frontage:'GOLA SIZZLERS' },
});

export function createFootprintModel(feature, placement, place, {font=null,detail=null}={}) {
  const treatment=FACADE_MATERIALS[place.id],root=new THREE.Group(),buckets=new Map();
  const materials=new Map();
  function material(key,color,emissive=null){
    if(!materials.has(key)){
      const m=new THREE.MeshStandardMaterial({color,roughness:.65});m.name=key;
      if(emissive){m.emissive.set(emissive);m.emissiveIntensity=1.15;}
      materials.set(key,m);
    }
    return materials.get(key);
  }
  const wall=material('facade',treatment.wall),roof=material('roof',treatment.roof),frame=material('mullions',treatment.frame);
  const glass=material('glass',treatment.glass);
  const panes=[glass,material('window-neutral','#bbc4c6','#e3e9e5'),material('window-warm','#bbb39e','#e8dab3'),material('window-cool','#99aab3','#bfd5de')];
  const glows=panes.map((pane,i)=>{if(!i)return null;const m=material(pane.name+'-glow',pane.color,pane.emissive);m.transparent=true;m.opacity=.16;m.depthWrite=false;return m;});
  const origin=mercator(placement.center),scale=metreScale(placement.center[1]);
  const local=point=>{const p=mercator(point);return [(p[0]-origin[0])/scale,(p[1]-origin[1])/scale];};
  function add(geometry,mat){const list=buckets.get(mat)||[];if(!geometry.getAttribute('uv'))geometry.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count*2),2));list.push(geometry);buckets.set(mat,list);}
  for(const part of feature.properties.parts?.length?feature.properties.parts:[feature]){
  const polygons=part.geometry.type==='Polygon'?[part.geometry.coordinates]:part.geometry.coordinates;
  const base=Math.max(0,Number(part.properties?.render_min_height)||0),height=Number(part.properties?.render_height)||8;
  for(const rings of polygons){
    const localRings=rings.map(ring=>ring.map(local));
    const shape=new THREE.Shape(localRings[0].map(([x,z])=>new THREE.Vector2(x,-z)));
    shape.holes=localRings.slice(1).map(ring=>new THREE.Path(ring.map(([x,z])=>new THREE.Vector2(x,-z))));
    const xs=localRings[0].map(p=>p[0]),zs=localRings[0].map(p=>p[1]);
    const taper=treatment.gothic&&height-base>40&&Math.min(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))<27;
    const sculptural=place.category==='monument'&&detail;
    const wallTop=sculptural||treatment.canopy?base+.12:taper?base+(height-base)*.76:height;
    const extrusion=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.1,wallTop-base),bevelEnabled:false,steps:1});
    extrusion.rotateX(-Math.PI/2);extrusion.translate(0,base,0);
    for(const group of extrusion.groups){
      const geo=new THREE.BufferGeometry();
      for(const name of ['position','normal'])geo.setAttribute(name,new THREE.BufferAttribute(extrusion.attributes[name].array.slice(group.start*3,(group.start+group.count)*3),3));
      add(geo,group.materialIndex===0?roof:wall);
    }
    extrusion.dispose();
    if(taper){
      const ring=localRings[0],cx=xs.reduce((a,b)=>a+b,0)/xs.length,cz=zs.reduce((a,b)=>a+b,0)/zs.length,vertices=[];
      for(let i=1;i<ring.length;i++)vertices.push(ring[i-1][0],wallTop,ring[i-1][1],ring[i][0],wallTop,ring[i][1],cx,height,cz);
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();add(geo,wall);
    }
    if(treatment.canopy){
      const canopy=new THREE.ShapeGeometry(shape);canopy.rotateX(-Math.PI/2);
      const positions=canopy.getAttribute('position');for(let i=0;i<positions.count;i++)positions.setY(i,i===0?height:height-.8*(.5+.5*Math.sin(positions.getX(i)*.35+positions.getZ(i)*.27)));
      canopy.computeVertexNormals();add(canopy,material('mirrored-canopy','#a99b75'));
      for(const [x,z] of localRings[0].filter((_,i)=>i%2===0)){
        const column=new THREE.CylinderGeometry(.16,.16,Math.max(.2,height-.3),8);
        column.translate(Math.max(Math.min(...xs)+.2,Math.min(Math.max(...xs)-.2,x)),(height-.3)/2,Math.max(Math.min(...zs)+.2,Math.min(Math.max(...zs)-.2,z)));add(column,frame);
      }
    }
    if(sculptural||treatment.canopy)continue;
    for(const ring of localRings){
      const signed=ring.reduce((sum,p,i)=>{const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-q[0]*p[1];},0);
      for(let i=1;i<ring.length;i++){
        const [ax,az]=ring[i-1],[bx,bz]=ring[i],dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
        if(length<2.4)continue;
        const nx=(signed>0?dz:-dz)/length,nz=(signed>0?-dx:dx)/length,angle=Math.atan2(nx,nz);
        const spacing=treatment.gothic?4:treatment.bays?8:treatment.curtain?1.9:treatment.sparse?length/2:2.5,cols=Math.max(1,Math.floor(length/spacing));
        const rows=treatment.sparse?1:treatment.floors&&height>50?treatment.floors:treatment.bays?1:Math.max(1,Math.min(45,Math.floor((wallTop-base)/(treatment.gothic?8:3.2)))),floor=(wallTop-base)/rows;
        const paneW=Math.min(treatment.bays?5.7:treatment.curtain?1.35:1.1,length/cols-.45),paneH=Math.min(treatment.bays?height*.74:treatment.curtain?2.05:1.55,floor*.66);
        for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
          const t=(col+.5)/cols,x=ax+dx*t,z=az+dz*t,y=base+(treatment.sparse ? .74 : row+.48)*floor;
          const panel=(w,h,offset,mat)=>{const geo=new THREE.PlaneGeometry(w,h);geo.rotateY(angle);geo.translate(x+nx*offset,y,z+nz*offset);add(geo,mat);};
          panel(paneW+.18,paneH+.18,.018,frame);
          // Neighboring curtain-wall panes share a room. Deterministic occupancy
          // avoids a checkerboard and keeps bedrooms/offices dark between lit rooms.
          let seed=Math.imul(row+1,73856093)^Math.imul((treatment.curtain?Math.floor(col/2):col)+1,19349663)^Math.imul(i+1,83492791);
          seed=Math.imul(seed^(seed>>>16),0x45d9f3b);seed=(seed^(seed>>>16))>>>0;
          const light=seed%100<48?1+(seed>>>8)%3:0;
          panel(paneW,paneH,.032,panes[light]);
          if(light)panel(paneW+.36,paneH+.36,.052,glows[light]);
        }
        // Recessed curtain walls retain opaque metal spandrel bands, not luminous solid walls.
        if(treatment.curtain)for(let row=1;row<rows;row++){
          const geo=new THREE.PlaneGeometry(length,.2);geo.rotateY(angle);geo.translate((ax+bx)/2+nx*.045,base+row*floor,(az+bz)/2+nz*.045);add(geo,frame);
        }
      }
    }
  }
  }
  if(detail&&place.category==='monument'){
    detail.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(detail),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
    const transform=new THREE.Matrix4().makeTranslation(-center.x,-box.min.y,-center.z);
    transform.premultiply(new THREE.Matrix4().makeScale(placement.width/size.x,placement.height/size.y,placement.depth/size.z));
    transform.premultiply(new THREE.Matrix4().makeRotationY(placement.bearing*Math.PI/180));
    const edges=(feature.geometry.type==='Polygon'?[feature.geometry.coordinates]:feature.geometry.coordinates).flatMap(r=>r[0].map(local).slice(1).map((b,i)=>[local(r[0][i]),b]));
    detail.traverse(mesh=>{if(!mesh.isMesh)return;const geo=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld).applyMatrix4(transform),pos=geo.getAttribute('position');
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),z=pos.getZ(i),point=geographic([origin[0]+x*scale,origin[1]+z*scale]);
        if(featureContains(feature.geometry,point))continue;
        let best=null;for(const [a,b] of edges){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1))),px=a[0]+t*dx,pz=a[1]+t*dz,d=(x-px)**2+(z-pz)**2;if(!best||d<best.d)best={x:px,z:pz,d};}
        if(best)pos.setXYZ(i,best.x,pos.getY(i),best.z);
      }
      geo.computeVertexNormals();add(geo,mesh.material.clone());
    });
  }
  // Physical storefront signs, baked into the mesh; this is not a map label/card.
  if(treatment.frontage){
    const ring=feature.geometry.type==='Polygon'?feature.geometry.coordinates[0]:feature.geometry.coordinates[0][0];
    const points=ring.map(local),signed=points.reduce((a,p,i)=>{const q=points[(i+1)%points.length];return a+p[0]*q[1]-q[0]*p[1];},0);
    const target=(treatment.front??180)*Math.PI/180;let best=null;
    for(let i=1;i<points.length;i++){
      const [ax,az]=points[i-1],[bx,bz]=points[i],dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
      if(length<2)continue;const nx=(signed>0?dz:-dz)/length,nz=(signed>0?-dx:dx)/length;
      const score=(nx*Math.sin(target)-nz*Math.cos(target))*Math.min(length,30);
      if(!best||score>best.score)best={score,x:(ax+bx)/2,z:(az+bz)/2,nx,nz,length,angle:Math.atan2(nx,nz)};
    }
    if(best){
      const w=Math.min(best.length*.8,treatment.bays?24:10),h=treatment.bays?1.1:.65,y=Math.min(placement.height*.72,treatment.bays?11:3.2);
      const sign=material('signage',treatment.sign||'#363d41');
      const panel=new THREE.PlaneGeometry(w,h);panel.rotateY(best.angle);panel.translate(best.x+best.nx*.07,y,best.z+best.nz*.07);add(panel,sign);
      if(font){
        const geo=new TextGeometry(treatment.frontage,{font,size:.45,depth:.015,curveSegments:2,bevelEnabled:false});geo.computeBoundingBox();
        const bounds=geo.boundingBox,scale=Math.min((w-.25)/(bounds.max.x-bounds.min.x),h*.55/(bounds.max.y-bounds.min.y));
        geo.translate(-(bounds.min.x+bounds.max.x)/2,-(bounds.min.y+bounds.max.y)/2,0);geo.scale(scale,scale,scale);geo.rotateY(best.angle);geo.translate(best.x+best.nx*.085,y,best.z+best.nz*.085);
        const color=['pho-tien-thanh','kinton-ramen-waterloo'].includes(place.id)?'#e4c464':'#e0e2dc';
        add(geo,material('sign-lettering',color,'#c4d3d8'));
      }
    }
  }
  for(const [mat,geometries] of buckets){
    const merged=mergeGeometries(geometries.map(g=>g.index?g.toNonIndexed():g),false),geometry=mergeVertices(merged,.00001);
    merged.dispose();geometries.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,mat);mesh.name=mat.name;root.add(mesh);
  }
  root.name=place.id;root.userData={geographic:true,exactSourceFootprint:true,sourceHeight:placement.height,sourceFeatureId:feature.properties.sourceFeatureId};
  return root;
}
