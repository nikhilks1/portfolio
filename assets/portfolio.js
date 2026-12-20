'use strict';

const mq=document.getElementById('mq');
for(const item of [...mq.children]){
  const copy=item.cloneNode(true);
  copy.setAttribute('aria-hidden','true');
  mq.append(copy);
}

const fill=document.querySelector('#spine .fill'),pk=document.querySelector('#spine .packet'),
      pct=document.getElementById('pct'),marker=document.querySelector('.marker');
let scrollFrame=0,lastPercentage=-1;
function updateProgress(){
  scrollFrame=0;
  const page=document.scrollingElement;
  const distance=page.scrollHeight-page.clientHeight;
  const fraction=distance>0?Math.max(0,Math.min(1,page.scrollTop/distance)):0;
  const percentage=Math.round(fraction*100);
  fill.style.transform='scaleY('+fraction+')';
  pk.style.top='clamp(0px, calc('+(fraction*100)+'% - 5px), calc(100% - 10px))';
  if(percentage===lastPercentage)return;
  lastPercentage=percentage;
  pct.textContent=percentage+'%';
  marker.setAttribute('aria-valuenow',percentage);
}
function scheduleProgress(){
  if(!scrollFrame)scrollFrame=requestAnimationFrame(updateProgress);
}
addEventListener('scroll',scheduleProgress,{passive:true});
addEventListener('resize',scheduleProgress,{passive:true});
if('ResizeObserver' in window)new ResizeObserver(scheduleProgress).observe(document.body);
updateProgress();

// Measure only on layout changes, including rotation and font resizing.
if('ResizeObserver' in window){
  const cardSizes=new ResizeObserver(entries=>{
    for(const {target} of entries){
      target.style.setProperty('--card-height',target.offsetHeight+'px');
    }
  });
  document.querySelectorAll('.stack .card').forEach(card=>cardSizes.observe(card));
}

const mb=document.querySelector('.menu-btn'),nl=document.getElementById('navlinks');
function closeMenu(){
  nl.classList.remove('open');
  mb.setAttribute('aria-expanded','false');
}
mb.addEventListener('click',()=>mb.setAttribute('aria-expanded',nl.classList.toggle('open')));
nl.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu()});
document.querySelector('nav.top').addEventListener('keydown',e=>{
  if(e.key==='Escape'&&nl.classList.contains('open')){closeMenu();mb.focus()}
});

document.documentElement.classList.add('has-menu');
document.addEventListener('click',event=>{
  if(!mb.contains(event.target)&&!nl.contains(event.target))closeMenu();
});
document.addEventListener('focusin',event=>{
  if(!event.target.closest('nav.top'))closeMenu();
});
matchMedia('(max-width:720px)').addEventListener?.('change',closeMenu);

const cf=document.getElementById('cform');
const draftNote=document.getElementById('cform-note');
const gmailLink=document.getElementById('cf-gmail');
cf.addEventListener('input',event=>{
  event.target.setCustomValidity?.('');
  draftNote.hidden=true;
  gmailLink.removeAttribute('href');
});
cf.addEventListener('submit',e=>{
  e.preventDefault();
  // Keep the destination fixed. Visitor input is limited to the subject and body.
  for(const field of cf.querySelectorAll('[required]')){
    if(!field.value.trim()){
      field.setCustomValidity('Please enter a value.');
      field.reportValidity();
      return;
    }
  }
  const data=new FormData(cf);
  const name=data.get('name').trim(),email=data.get('email').trim(),message=data.get('message').trim();
  const subject=encodeURIComponent('Portfolio inquiry from '+name.replace(/[\r\n]+/g,' '));
  const body=encodeURIComponent(message+'\r\n\r\n'+name+' <'+email+'>');
  const recipient=document.querySelector('.contact .mail').href.slice('mailto:'.length);
  gmailLink.href='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(recipient)+'&su='+subject+'&body='+body;
  draftNote.hidden=false;
  location.href='mailto:'+recipient+'?subject='+subject+'&body='+body;
});

const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
if('IntersectionObserver' in window&&!motionPreference.matches){
  document.documentElement.classList.add('reveal-enabled');
  const reveal=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(!entry.isIntersecting)return;
    entry.target.classList.add('in');
    reveal.unobserve(entry.target);
  }),{threshold:.12});
  document.querySelectorAll('.reveal').forEach(element=>reveal.observe(element));

  const counts=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(!entry.isIntersecting)return;
    const element=entry.target;
    counts.unobserve(element);
    const end=Number(element.dataset.count),suffix=element.dataset.suffix||'',start=performance.now();
    function step(now){
      const progress=motionPreference.matches?1:Math.min((now-start)/950,1);
      element.textContent=Math.round(end*(1-Math.pow(1-progress,3)))+suffix;
      if(progress<1)requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }),{threshold:.6});
  document.querySelectorAll('[data-count]').forEach(element=>counts.observe(element));
}
