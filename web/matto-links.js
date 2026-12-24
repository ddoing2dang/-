(()=>{
 if(window.APP_CONFIG?.platform!=='desktop')return;
 const slides=[
  ['SOOP','마또 방송국','방송 보러 가기','https://www.sooplive.com/station/mattomaro'],
  ['MY ZOO','마이주 팬카페','카페 놀러 가기','https://cafe.naver.com/welcometomyzoo'],
  ['LOLCHESS.GG','전적 검색','내 기록 확인하기','https://lolchess.gg/']
 ];
 const rail=document.createElement('aside'),work=document.querySelector('.workspace'),nav=document.querySelector('nav.tabs');
 rail.id='mattoLinks';rail.hidden=true;rail.setAttribute('aria-label','마또 바로가기');
 const controls=document.createElement('div');controls.className='ml-controls';
 const cards=[],buttons=[];
 let index=0,timer,hover=false,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const button=label=>{
  const el=document.createElement('button');el.type='button';el.setAttribute('aria-label',label);el.title=label;controls.append(el);return el;
 };
 slides.forEach(([brand,title,cta,url],i)=>{
  const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';
  a.className='ml-card ml-'+i;
  for(const [tag,label] of [['small',brand],['strong',title],['span',cta+'  ↗']]){
   const e=document.createElement(tag);e.textContent=label;a.append(e);
  }
  rail.append(a);cards.push(a);
  const b=button(title+' 배너 보기');b.onclick=()=>show(i);buttons.push(b);
 });
 const toggle=button('자동 전환');toggle.className='ml-toggle';
 rail.append(controls);document.body.append(rail);
 function schedule(){
  clearTimeout(timer);
  if(!paused&&!hover&&!rail.hidden&&!document.hidden&&!rail.querySelector(':focus-visible'))
   timer=setTimeout(()=>show((index+1)%cards.length),6000);
 }
 function show(n){
  index=n;
  cards.forEach((a,i)=>{
   a.inert=i!==n;a.classList.toggle('ml-active',i===n);
   buttons[i].setAttribute('aria-pressed',String(i===n));
  });
  toggle.textContent=paused?'▶':'Ⅱ';
  toggle.title=paused?'자동 전환 시작':'자동 전환 멈춤';
  toggle.setAttribute('aria-label',toggle.title);
  schedule();
 }
 toggle.onclick=()=>{paused=!paused;show(index);};
 rail.onpointerenter=()=>{hover=true;schedule();};
 rail.onpointerleave=()=>{hover=false;schedule();};
 controls.onpointerdown=e=>{if(e.button===0)e.preventDefault();};
 rail.onfocusin=schedule;rail.onfocusout=()=>queueMicrotask(schedule);
 document.addEventListener('visibilitychange',schedule);
 let frame;
 function layout(){
  frame=0;
  const top=Math.max(12,nav.getBoundingClientRect().bottom+16);
  const view=work.dataset.view;
  const content=view==='editor'?document.getElementById('preview'):work.querySelector('.tools');
  const left=Math.ceil(content.getBoundingClientRect().right)+22;
  const width=Math.floor(Math.min(300,document.documentElement.clientWidth-left-24,(innerHeight-top-20)/2));
  const hide=innerWidth<1360||width<184||!content.offsetWidth||!!work.querySelector('.zoomed');
  if(!hide)Object.assign(rail.style,{top:top+'px',left:left+'px',width:width+'px'});
  if(rail.hidden!==hide){rail.hidden=hide;schedule();}
 }
 function requestLayout(){if(!frame)frame=requestAnimationFrame(layout);}
 const resize=new ResizeObserver(requestLayout);
 for(const el of [work,nav,work.querySelector('.tools'),document.getElementById('preview')])resize.observe(el);
 new MutationObserver(requestLayout).observe(work,{attributes:true,attributeFilter:['data-view']});
 new MutationObserver(requestLayout).observe(document.getElementById('preview'),{attributes:true,attributeFilter:['class']});
 window.addEventListener('scroll',requestLayout,{passive:true});
 window.addEventListener('resize',requestLayout);
 show(0);layout();
})();
