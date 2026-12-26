// 3D spine-leaf fabric hero
(function(){
  const canvas=document.getElementById('net3d');
  if(!canvas)return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(motion.matches||navigator.connection?.saveData)return;
  // Leave the static diagram in place if the library cannot load.
  if(!window.THREE){
    const script=document.createElement('script');
    script.src=new URL('./vendor/three.min.js',document.currentScript.src).href;
    script.onload=start;
    document.head.append(script);
    return;
  }
  start();

  function start(){
    let renderer;
    try{renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true})}catch(e){return}

    const ACCENT=new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
    const scene=new THREE.Scene();
    scene.fog=new THREE.Fog(0x0b0b0d,10,22);
    const camera=new THREE.PerspectiveCamera(42,1,0.1,100);
    camera.position.set(0,0.9,11);
    camera.lookAt(0,0,0);

    const rig=new THREE.Group();scene.add(rig);      // pointer parallax
    const fab=new THREE.Group();rig.add(fab);        // the fabric itself
    fab.position.set(1.9,0.2,0);
    fab.rotation.set(-0.10,-0.42,0);

    // --- switch factory: dark box + lime edges + glow port strip ---
    const edgeMat=new THREE.LineBasicMaterial({color:ACCENT,transparent:true,opacity:0.75});
    const edgeMatDim=new THREE.LineBasicMaterial({color:ACCENT,transparent:true,opacity:0.28});
    const fillMat=new THREE.MeshBasicMaterial({color:0x121216});
    const shapes=new Map();
    function makeSwitch(w,h,d,dim){
      const g=new THREE.Group();
      const key=[w,h,d].join(",");
      if(!shapes.has(key)){
        const geo=new THREE.BoxGeometry(w,h,d);
        shapes.set(key,{geo,edges:new THREE.EdgesGeometry(geo)});
      }
      const {geo,edges}=shapes.get(key);
      g.add(new THREE.Mesh(geo,fillMat));
      g.add(new THREE.LineSegments(edges,dim?edgeMatDim:edgeMat));
      return g;
    }

    // --- Clos topology: 4 spines / 8 leaves / 16 hosts ---
    const spines=[],leaves=[],hosts=[];
    for(let i=0;i<4;i++){
      const s=makeSwitch(1.15,0.24,0.55);
      s.position.set((i-1.5)*2.0, 2.0, 0);
      fab.add(s);spines.push(s.position);
    }
    for(let i=0;i<8;i++){
      const l=makeSwitch(0.78,0.20,0.5);
      l.position.set((i-3.5)*1.12, 0, 0);
      fab.add(l);leaves.push(l.position);
    }
    for(let i=0;i<16;i++){
      const h=makeSwitch(0.30,0.34,0.30,true);
      h.position.set((i-7.5)*0.56, -1.7, ((i%2)-0.5)*0.55);
      fab.add(h);hosts.push(h.position);
    }

    // --- links: full spine↔leaf mesh + leaf↔host ---
    const links=[];
    spines.forEach(s=>leaves.forEach(l=>links.push([s,l])));
    hosts.forEach((h,i)=>links.push([leaves[i>>1],h]));
    const lpos=new Float32Array(links.length*6);
    links.forEach(([a,b],k)=>lpos.set([a.x,a.y,a.z,b.x,b.y,b.z],k*6));
    const lgeo=new THREE.BufferGeometry();
    lgeo.setAttribute('position',new THREE.BufferAttribute(lpos,3));
    fab.add(new THREE.LineSegments(lgeo,new THREE.LineBasicMaterial(
      {color:ACCENT,transparent:true,opacity:0.13,blending:THREE.AdditiveBlending,depthWrite:false})));

    // --- floor grid for depth ---
    const grid=new THREE.GridHelper(34,44,0x1e1e24,0x16161b);
    grid.position.y=-2.6;rig.add(grid);

    // --- packet streams: leaf → spine → leaf, and host hops ---
    const glowTex=(()=>{ // soft round sprite
      const c=document.createElement('canvas');c.width=c.height=64;
      const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);
      g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.45,'rgba(255,255,255,.5)');
      g.addColorStop(1,'rgba(255,255,255,0)');
      x.fillStyle=g;x.fillRect(0,0,64,64);
      return new THREE.CanvasTexture(c);
    })();
    const PK=42,packets=[];
    // A single points buffer replaces one sprite and material per packet.
    const points=new THREE.BufferGeometry();
    const positions=new THREE.BufferAttribute(new Float32Array(PK*3),3).setUsage(THREE.DynamicDrawUsage);
    const colors=new THREE.BufferAttribute(new Float32Array(PK*3),3).setUsage(THREE.DynamicDrawUsage);
    points.setAttribute('position',positions);
    points.setAttribute('color',colors);
    const pkMat=new THREE.PointsMaterial({map:glowTex,size:.2,vertexColors:true,transparent:true,
      blending:THREE.AdditiveBlending,depthWrite:false});
    const stream=new THREE.Points(points,pkMat);
    stream.frustumCulled=false;
    fab.add(stream);
    const point=new THREE.Vector3();
    function newPath(){
      // random two-hop journey through the fabric
      const l1=leaves[Math.floor(Math.random()*8)];
      const sp=spines[Math.floor(Math.random()*4)];
      const l2=leaves[Math.floor(Math.random()*8)];
      const hi=Math.floor(Math.random()*16);
      return Math.random()<0.3
        ? [hosts[hi],leaves[hi>>1],spines[Math.floor(Math.random()*4)]]
        : [l1,sp,l2];
    }
    for(let i=0;i<PK;i++){
      packets.push({path:newPath(),t:Math.random()*2,s:0.55+Math.random()*0.9});
    }

    let mx=0,my=0,tx=0,ty=0;
    let elapsed=0,previous=0,frameId=0,visible=true;
    const hero=canvas.closest('.hero');
    const compact=matchMedia('(max-width:720px), (max-width:1024px) and (orientation:portrait), (min-width:560px) and (max-width:1024px) and (max-height:540px)');

    // Passive touch events let the browser keep scrolling and pinch zoom.
    let finger=null,releaseAt=0;
    const clamp=value=>Math.max(-.5,Math.min(.5,value));
    function steer(touch){
      const rect=canvas.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      tx=clamp((touch.clientX-rect.left)/rect.width-.5);
      ty=clamp((touch.clientY-rect.top)/rect.height-.5);
    }
    function release(){
      finger=null;
      releaseAt=0;
      tx=ty=0;
    }
    hero.addEventListener('touchstart',event=>{
      if(event.touches.length!==1||motion.matches||!visible||
         event.target.closest('a,button,input,textarea,select'))return release();
      const touch=event.touches[0];
      finger=touch.identifier;
      releaseAt=0;
      steer(touch);
    },{passive:true});
    hero.addEventListener('touchmove',event=>{
      if(finger===null)return;
      const touch=event.touches[0];
      if(event.touches.length!==1||touch.identifier!==finger)return release();
      steer(touch);
    },{passive:true});
    hero.addEventListener('touchend',()=>{
      if(finger===null)return;
      finger=null;
      releaseAt=performance.now()+110;
    },{passive:true});
    hero.addEventListener('touchcancel',release,{passive:true});
    addEventListener('blur',release);
    addEventListener('pointermove',event=>{
      if(event.pointerType==='touch'||finger!==null||motion.matches||!visible)return;
      releaseAt=0;
      tx=event.clientX/innerWidth-.5;
      ty=event.clientY/innerHeight-.5;
    },{passive:true});
    addEventListener('pointerout',event=>{
      if(event.pointerType!=='touch'&&!event.relatedTarget&&finger===null)release();
    },{passive:true});

    function draw(dt){
      elapsed+=dt;
      fab.rotation.y=(compact.matches?-.12:-.42)+Math.sin(elapsed*.18)*.06;
      fab.position.y=(compact.matches?-.1:.2)+Math.sin(elapsed*.5)*.05;
      if(releaseAt&&performance.now()>=releaseAt)release();
      const touching=finger!==null||releaseAt!==0;
      const ease=1-Math.exp(-dt*(touching?12:4.5));
      mx+=(tx*(touching?2:1)-mx)*ease;
      my+=(ty*(touching?2:1)-my)*ease;
      rig.rotation.y=motion.matches?0:mx*.22;
      rig.rotation.x=motion.matches?0:my*.12;
      const shift=touching?tx*.64:0;
      rig.position.x=motion.matches?0:rig.position.x+(shift-rig.position.x)*ease;
      for(let i=0;i<PK;i++){
        const packet=packets[i];
        packet.t+=packet.s*dt;
        if(packet.t>=2){packet.t-=2;packet.path=newPath()}
        const segment=packet.t<1?0:1;
        point.lerpVectors(packet.path[segment],packet.path[segment+1],packet.t%1);
        const brightness=Math.sin(packet.t*.5*Math.PI)*.9+.1;
        positions.setXYZ(i,point.x,point.y,point.z);
        colors.setXYZ(i,ACCENT.r*brightness,ACCENT.g*brightness,ACCENT.b*brightness);
      }
      positions.needsUpdate=colors.needsUpdate=true;
      renderer.render(scene,camera);
    }

    function resize(){
      const width=canvas.clientWidth,height=canvas.clientHeight;
      if(!width||!height)return;
      // Bound the drawing buffer on high-density and ultrawide screens.
      const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(3000000/(width*height)));
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      renderer.setSize(width,height,false);
      camera.aspect=width/height;
      fab.position.x=compact.matches?0:1.9;
      // Let outer switches bleed past the edges behind the mobile headline.
      camera.zoom=compact.matches?Math.min(1.55,camera.aspect*1.35):1;
      camera.updateProjectionMatrix();
      pkMat.size=.21*camera.zoom;
      draw(0);
    }

    let lost=false;
    function tick(now){
      if(lost||motion.matches||!visible||document.hidden)return;
      if(previous && now-previous<15){frameId=requestAnimationFrame(tick);return}
      draw(previous?Math.min((now-previous)/1000,.05):0);
      previous=now;
      frameId=requestAnimationFrame(tick);
    }
    function updateAnimation(){
      cancelAnimationFrame(frameId);
      previous=0;
      if(lost||!visible||document.hidden||motion.matches)release();
      if(lost||!visible||document.hidden)return;
      if(!motion.matches){
        frameId=requestAnimationFrame(tick);
      }else{
        draw(0);
      }
    }

    resize();
    hero.classList.add('has-webgl');
    if('ResizeObserver' in window)new ResizeObserver(resize).observe(canvas);
    else addEventListener('resize',resize,{passive:true});
    if('IntersectionObserver' in window){
      new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;updateAnimation()}).observe(hero);
    }
    document.addEventListener('visibilitychange',updateAnimation);
    motion.addEventListener?.('change',updateAnimation);
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      lost=true;
      hero.classList.remove('has-webgl');
      updateAnimation();
    });
    canvas.addEventListener('webglcontextrestored',()=>{
      lost=false;
      resize();
      hero.classList.add('has-webgl');
      updateAnimation();
    });
    updateAnimation();
  }
})();
