const lightbox = document.querySelector('#lightbox');
const enlargedImage = document.querySelector('#lightbox-image');
const caption = document.querySelector('#lightbox-caption');
const previousPhoto = document.querySelector('#lightbox-prev');
const nextPhoto = document.querySelector('#lightbox-next');
let opener, viewingPhotos, viewingIndex;
function element(tag, className, text) {
  const el=document.createElement(tag);
  if(className)el.className=className;
  if(text)el.textContent=text;
  return el;
}
function link(url,text) {
  const a=element('a','source-link',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function collectionKey(path) {
  return path.slice(1).toLowerCase();
}
function collectionURL(key) {
  const url=new URL(window.location.href);
  if(key)url.searchParams.set('collection',key);
  else url.searchParams.delete('collection');
  url.hash='#work';
  return url.href;
}
function searchText(value) {
  return value.toLowerCase().replace(/[’']/g,'').trim();
}
function showPhoto(index) {
  const item=viewingPhotos?.[index];
  if(!item)return;
  viewingIndex=index;
  enlargedImage.src=item.src;
  enlargedImage.alt=item.alt;
  const title=item.gallery?item.collection:`${item.title} — ${item.collection}`;
  caption.textContent=`${title} · ${index+1} / ${viewingPhotos.length}`;
  previousPhoto.setAttribute('aria-disabled',String(index===0));
  nextPhoto.setAttribute('aria-disabled',String(index===viewingPhotos.length-1));
}
function photo(item,index,photos) {
  const featured=index<4 && !item.gallery;
  const layout=featured ? ([0,3].includes(index)?'wide':'narrow') : 'photo-tile';
  const button=element('button',`photo ${layout}`);
  button.type='button';button.dataset.photo='';button.setAttribute('aria-label',`Enlarge ${item.title}`);
  const img=element('img');img.src=item.src;img.alt=item.alt;img.loading='lazy';img.decoding='async';img.width=1200;img.height=800;
  const text=element('span');text.append(element('span','',item.gallery?item.collection:item.title),element('b','','↗'));
  button.append(img,text);
  if(!item.gallery)button.append(element('small','',item.collection));
  button.addEventListener('click',()=>{
    opener=button;
    viewingPhotos=photos;
    showPhoto(index);
    lightbox.showModal();
  });
  img.addEventListener('error',()=>{button.disabled=true;text.textContent='Photograph unavailable';});
  return button;
}
function renderGallery(selected, albums) {
  const grid=document.querySelector('#photo-grid');
  const toolbar=document.querySelector('#gallery-toolbar');
  const browse=document.querySelector('#gallery-browse');
  const picker=document.querySelector('#collection-picker');
  const search=document.querySelector('#collection-search');
  const list=document.querySelector('#collection-list');
  const empty=document.querySelector('#collection-empty');
  const copy=document.querySelector('#gallery-copy');
  const shareUrl=document.querySelector('#gallery-share-url');
  const shareStatus=document.querySelector('#gallery-share-status');
  const title=document.querySelector('#gallery-title');
  const total=document.querySelector('#gallery-total');
  const count=document.querySelector('#gallery-count');
  const more=document.querySelector('#gallery-more');
  const unique=new Map();
  for (const item of [...selected,...albums.flatMap(album=>album.photos)]) {
    if(!unique.has(item.id))unique.set(item.id,item);
  }
  const groups=new Map([['',{title:'All photos',photos:[...unique.values()]}]]);
  for(const album of albums)groups.set(collectionKey(album.path),album);

  let activeKey, photos, shown;
  function addPage(moveFocus=false) {
    const cards=photos.slice(shown,shown+24).map((item,index)=>photo(item,shown+index,photos));
    grid.append(...cards);
    shown+=cards.length;
    more.hidden=shown===photos.length;
    count.textContent=photos.length?`Showing ${shown} of ${photos.length} photos`:'';
    if(moveFocus)cards[0]?.focus();
  }
  function renderCollection() {
    const requested=new URL(window.location.href).searchParams.get('collection');
    const key=groups.has(requested)?requested:'';
    if(activeKey===key)return;
    if(lightbox.open)lightbox.close();
    activeKey=key;
    const group=groups.get(key);
    photos=group.photos;
    shown=0;
    title.textContent=group.title;
    total.textContent=`${photos.length.toLocaleString('en-US')} ${photos.length===1?'photo':'photos'}`;
    shareUrl.hidden=true;
    shareStatus.textContent='';
    copy.textContent='Copy link';
    for(const entry of entries)entry.link.setAttribute('aria-current',String(entry.key===activeKey));
    grid.replaceChildren();
    addPage();
  }
  const entries=[...groups].map(([key,group])=>{
    const item=element('li','collection-item');
    const anchor=element('a','collection-option');
    anchor.href=collectionURL(key);
    const img=element('img');
    img.alt='';
    img.loading='lazy';
    img.decoding='async';
    img.width=72;
    img.height=72;
    if(group.photos.length)img.src=group.photos[0].src;
    const label=element('span','collection-label');
    label.append(element('strong','',group.title),element('small','',`${group.photos.length.toLocaleString('en-US')} ${group.photos.length===1?'photo':'photos'}`));
    anchor.append(img,label,element('span','collection-arrow','→'));
    anchor.children[2].setAttribute('aria-hidden','true');
    item.append(anchor);
    list.append(item);
    anchor.addEventListener('click',event=>{
      if(event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
      event.preventDefault();
      const next=collectionURL(key);
      if(next!==window.location.href)window.history.pushState(null,'',next);
      renderCollection();
      picker.close();
      document.querySelector('#work').scrollIntoView({behavior:'instant'});
    });
    return {item,link:anchor,key,title:group.title};
  });
  function filterCollections() {
    const query=searchText(search.value);
    let matches=0;
    for(const entry of entries) {
      entry.item.hidden=!searchText(entry.title).includes(query);
      if(!entry.item.hidden)matches++;
    }
    empty.hidden=matches!==0;
    list.scrollTop=0;
  }
  browse.addEventListener('click',()=>{
    search.value='';
    filterCollections();
    picker.showModal();
  });
  picker.addEventListener('close',()=>browse.focus({preventScroll:true}));
  document.querySelector('#collection-close').addEventListener('click',()=>picker.close());
  search.addEventListener('input',filterCollections);
  copy.addEventListener('click',async()=>{
    const url=collectionURL(activeKey);
    try {
      await navigator.clipboard.writeText(url);
      if(url!==collectionURL(activeKey))return;
      copy.textContent='Copied';
      shareStatus.textContent='Collection link copied.';
    } catch {
      if(url!==collectionURL(activeKey))return;
      shareUrl.value=url;
      shareUrl.hidden=false;
      shareUrl.focus();
      shareUrl.select();
      shareStatus.textContent='Collection link ready to copy.';
    }
  });
  toolbar.hidden=albums.length===0;
  more.addEventListener('click',()=>addPage(true));
  window.addEventListener('popstate',renderCollection);
  renderCollection();
}
function renderFeatured(data) {
  const media=new Map([...data.photos,...data.videos].map(item=>[item.id,item]));
  for(const image of document.querySelectorAll('[data-project-image]')) {
    const item=media.get(image.dataset.projectImage);
    if(item)image.src=item.poster||item.src;
  }
  for(const anchor of document.querySelectorAll('[data-film-link]')) {
    if(media.has(anchor.dataset.filmLink))anchor.href=`#film-${anchor.dataset.filmLink}`;
  }
}
function film(item,index) {
  const card=element('article',`film-card ${item.orientation} ${index===0?'feature':''}`);
  card.id=`film-${item.id}`;
  const frame=element('div','video-frame');
  const video=element('video');video.poster=item.poster;video.preload='none';video.playsInline=true;video.muted=true;video.defaultMuted=true;video.setAttribute('aria-label',item.title);
  const play=element('button','play-film',`Play ${item.title}`);play.type='button';play.setAttribute('aria-label',`Play ${item.title}`);
  const error=element('p','video-error');error.setAttribute('role','status');
  play.addEventListener('click',async()=>{
    document.querySelectorAll('video').forEach(v=>{if(v!==video)v.pause();});
    if(!video.getAttribute('src')){video.muted=false;video.src=item.src;}
    video.controls=true;play.hidden=true;error.textContent='';
    try{await video.play();}catch{play.hidden=false;error.textContent='Playback could not start. Try again or view the source below.';}
  });
  video.addEventListener('play',()=>document.querySelectorAll('video').forEach(v=>{if(v!==video)v.pause();}));
  video.addEventListener('error',()=>{play.hidden=false;error.textContent='This clip is unavailable here. View it on SmugMug below.';});
  frame.append(video,play);
  const info=element('div','film-info');info.append(element('p','eyebrow',`${String(index+1).padStart(2,'0')} / ${item.collection}`),element('h3','',item.title),element('p','film-description',item.description),link(item.page,'View film on SmugMug ↗'),link(new URL('./',item.page).href,'Explore the collection ↗'),error);
  card.append(frame,info);return card;
}
async function loadPortfolio() {
  const status=document.querySelector('#portfolio-status');
  try{
    const res=await fetch('/api/portfolio');if(!res.ok)throw new Error('unavailable');
    const data=await res.json();
    if(data.hero){const image=document.querySelector('#hero-photo');image.src=data.hero.src;image.alt=data.hero.alt;document.querySelector('#hero-caption').textContent=data.hero.title;}
    else{document.querySelector('.hero-image').hidden=true;}
    renderGallery(data.photos, data.gallery ?? []);
    const ordered=[...data.videos].sort((a,b)=>Number(a.orientation==='portrait')-Number(b.orientation==='portrait'));
    document.querySelector('#video-grid').replaceChildren(...ordered.map(film));
    renderFeatured(data);
    if(window.location.hash.startsWith('#film-')) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView({behavior:'instant'});
    }
    status.textContent=(data.photos.length || data.gallery?.length)?'':'The selected photographs are currently unavailable. View the portfolio on SmugMug below.';
    document.body.dataset.mediaSource=data.source;
  }catch{
    status.textContent='Selected work is temporarily unavailable. You can still view the portfolio on SmugMug below or inquire about a project.';
    document.querySelector('.hero-image').hidden=true;
    document.querySelector('#video-grid').append(link('https://www.instagram.com/stories/highlights/18031190329916377/','Watch selected work on Instagram ↗'));
  }
}
document.querySelector('#close-lightbox').addEventListener('click',()=>lightbox.close());
lightbox.addEventListener('click',event=>{if(event.target===lightbox){const b=lightbox.getBoundingClientRect();if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)lightbox.close();}});
previousPhoto.addEventListener('click',()=>showPhoto(viewingIndex-1));
nextPhoto.addEventListener('click',()=>showPhoto(viewingIndex+1));
lightbox.addEventListener('keydown',event=>{
  if(event.key!=='ArrowLeft' && event.key!=='ArrowRight')return;
  event.preventDefault();
  showPhoto(viewingIndex+(event.key==='ArrowLeft'?-1:1));
});
lightbox.addEventListener('close',()=>opener?.focus());
loadPortfolio();
