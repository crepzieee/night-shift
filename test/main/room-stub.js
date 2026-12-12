import * as THREE from 'three';
export function buildRoom(){ const scene=new THREE.Scene(); scene.background=new THREE.Color('#201510'); const camera=new THREE.PerspectiveCamera(50,1,.1,100); camera.position.set(0,1.6,3);
 const objects={}; ['telescope','radio','logbook','lamp'].forEach((k,i)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(.4,.4,.4),new THREE.MeshStandardMaterial({color:'#a86'})); m.position.set(-1.5+i,1,-1); scene.add(m); objects[k]=m;});
 scene.add(new THREE.HemisphereLight('#fff','#333',2)); const ray=new THREE.Raycaster();
 return { scene, camera, objects, update(){camera.lookAt(0,1,-1)}, pick(x,y){ray.setFromCamera({x,y},camera); const h=ray.intersectObjects(Object.values(objects)); if(!h.length) return null; return Object.keys(objects).find(k=>objects[k]===h[0].object);},
  anchor(k){return objects[k].position}, focus:async()=>{}, unfocus:async()=>{}, flashLamp:()=>new Promise(r=>setTimeout(r,1500)), setRadioOn(){}, resize(w,h){camera.aspect=w/h;camera.updateProjectionMatrix();} };
}
