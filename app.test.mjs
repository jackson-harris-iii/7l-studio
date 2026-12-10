import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('./app.js',import.meta.url),'utf8');

// Exercise the real player handlers without adding a browser dependency.
function playerHarness(startUrl="https://7lstudio.com/#work") {
  const nodes=[];
  function createElement(tag) {
    const attrs=new Map(), listeners=new Map();
    const node={tag,children:[],dataset:{},paused:true,playCalls:0,value:"",
      append(...children){this.children.push(...children);},
      replaceChildren(...children){this.children=children;},
      focus(){this.focused=true;},
      scrollIntoView(){this.scrolled=true;},
      showModal(){this.open=true;},
      close(){this.open=false;return this.emit('close');},
      select(){this.selected=true;},
      setAttribute(key,value){attrs.set(key,value);},
      getAttribute(key){return attrs.get(key)??null;},
      set src(value){attrs.set('src',value);},
      addEventListener(type,handler){listeners.set(type,handler);},
      async emit(type,event){await listeners.get(type)?.(event);},
      pause(){this.paused=true;},
      async play(){
        this.playCalls++;
        if(this.rejectPlay)throw new Error('Playback blocked');
        this.paused=false;
        await this.emit('play');
      },
    };
    nodes.push(node);return node;
  }
  const roots=new Map();
  const lists=new Map();
  const document={createElement,
    querySelector(selector){if(!roots.has(selector))roots.set(selector,createElement('root'));return roots.get(selector);},
    querySelectorAll(selector){return selector==='video'?nodes.filter(n=>n.tag==='video'):(lists.get(selector)??[]);},
  };
  const listeners=new Map(), writes=[], pushes=[];
  const window={
    location:{href:startUrl},
    history:{pushState(_state,_title,href){window.location.href=href;pushes.push(href);}},
    addEventListener(type,handler){listeners.set(type,handler);},
  };
  const navigator={clipboard:{async writeText(url){writes.push(url);}}};
  const context=vm.createContext({document,window,navigator,URL,fetch:()=>new Promise(()=>{})});
  vm.runInContext(source,context);
  function makeFilm(title,index) {
    const card=context.film({title,orientation:'portrait',collection:'Test collection',description:'Test film',
      src:`https://photos.smugmug.com/${title}.mp4`,poster:'https://photos.smugmug.com/poster.jpg',
      page:`https://jacksonharris.smugmug.com/7L-Studio-Films/i-${title}`},index);
    const [video,button]=card.children[0].children;
    return {video,button,error:card.children[1].children.at(-1)};
  }
  function pop(url) {
    window.location.href=url;
    listeners.get('popstate')?.();
  }
  return {makeFilm,renderGallery:context.renderGallery,renderFeatured:context.renderFeatured,
    createElement,lists,roots,writes,pushes,pop,navigator};
}

test('film starts only on request, enables sound, and pauses the previous film',async()=>{
  const {makeFilm}=playerHarness();
  const first=makeFilm('First',0),second=makeFilm('Second',1);
  for(const {video} of [first,second]){
    assert.equal(video.getAttribute('src'),null);
    assert.equal(video.playCalls,0);
    assert.equal(video.muted,true);
  }
  await first.button.emit('click');
  assert.equal(first.video.muted,false);
  assert.equal(first.video.paused,false);
  assert.equal(first.video.controls,true);
  assert.equal(first.button.hidden,true);
  assert.equal(first.video.getAttribute('src'),'https://photos.smugmug.com/First.mp4');
  await second.button.emit('click');
  assert.equal(first.video.paused,true);
  assert.equal(second.video.muted,false);
  assert.equal(second.video.paused,false);
  // Native controls must also prevent overlap and preserve the visitor's mute choice.
  first.video.muted=true;
  await first.video.play();
  assert.equal(second.video.paused,true);
  assert.equal(first.video.muted,true);
});

test('rejected playback restores Play and retry preserves the visitor mute choice',async()=>{
  const {video,button,error}=playerHarness().makeFilm('Retry',0);
  video.rejectPlay=true;
  await button.emit('click');
  assert.equal(button.hidden,false);
  assert.match(error.textContent,/Try again/);
  assert.equal(video.muted,false);
  video.muted=true;
  video.rejectPlay=false;
  await button.emit('click');
  assert.equal(button.hidden,true);
  assert.equal(error.textContent,'');
  assert.equal(video.paused,false);
  assert.equal(video.muted,true);
});

const selected={id:'first',title:'Selected',collection:'Selected work',src:'/first.jpg'};
const photos=Array.from({length:25},(_,index)=>({
  id:index===0?'first':String(index),title:`Photo ${index+1}`,collection:'Nikki’s Birthday',
  src:`/${index}.jpg`,gallery:true,
}));
const album={path:'/Event/Favorites',title:'Nikki’s Birthday',photos};
const base='https://7lstudio.com/';
const albumLink=`${base}?collection=event%2Ffavorites#work`;

test('gallery loads a linked collection first and preserves the all-photos selection on Back',async()=>{
  const {renderGallery,roots,pop,pushes}=playerHarness(albumLink);
  renderGallery([selected],[album]);
  const grid=roots.get('#photo-grid'),more=roots.get('#gallery-more');
  const count=roots.get('#gallery-count'),list=roots.get('#collection-list');
  const [all,collection]=list.children.map(row=>row.children[0]);
  assert.equal(grid.children.length,24);
  assert.equal(grid.children[0].getAttribute('aria-label'),'Enlarge Photo 1');
  assert.equal(collection.getAttribute('aria-current'),'true');
  assert.equal(count.textContent,'Showing 24 of 25 photos');
  await more.emit('click');
  assert.equal(grid.children.length,25);
  assert.equal(grid.children.at(-1).focused,true);
  assert.equal(more.hidden,true);

  await all.emit('click',{button:0,preventDefault(){}});
  assert.deepEqual(pushes,[base+'#work']);
  assert.equal(grid.children[0].getAttribute('aria-label'),'Enlarge Selected');
  assert.equal(count.textContent,'Showing 24 of 25 photos');

  pop(albumLink);
  assert.equal(grid.children[0].getAttribute('aria-label'),'Enlarge Photo 1');
  pop(base+'?collection=missing#work');
  assert.equal(all.getAttribute('aria-current'),'true');
  assert.equal(grid.children[0].getAttribute('aria-label'),'Enlarge Selected');
});
test('collection picker can search names, update the URL, and copy the current share link',async()=>{
  const {renderGallery,roots,pushes,writes,navigator}=playerHarness(base+'?ref=friend');
  renderGallery([selected],[album]);
  const browse=roots.get('#gallery-browse'), search=roots.get('#collection-search');
  const picker=roots.get('#collection-picker'), list=roots.get('#collection-list');
  const [all,collection]=list.children;
  await browse.emit('click');
  assert.equal(picker.open,true);
  search.value="Nikki's";
  await search.emit('input');
  assert.equal(all.hidden,true);
  assert.equal(collection.hidden,false);
  search.value='missing';
  await search.emit('input');
  assert.equal(roots.get('#collection-empty').hidden,false);
  search.value='Nikki';
  await search.emit('input');

  const expected=base+'?ref=friend&collection=event%2Ffavorites#work';
  assert.equal(collection.children[0].href,expected);
  await collection.children[0].emit('click',{button:0,preventDefault(){}});
  assert.deepEqual(pushes,[expected]);
  assert.equal(picker.open,false);
  assert.equal(browse.focused,true);

  const copy=roots.get('#gallery-copy');
  await copy.emit('click');
  assert.deepEqual(writes,[expected]);
  assert.equal(copy.textContent,'Copied');
  navigator.clipboard.writeText=async()=>{throw Error('Clipboard unavailable');};
  await copy.emit('click');
  const fallback=roots.get('#gallery-share-url');
  assert.equal(fallback.value,expected);
  assert.equal(fallback.hidden,false);
  assert.equal(fallback.selected,true);
});
test('lightbox moves through the selected collection before more photos are rendered',async()=>{
  const {renderGallery,roots}=playerHarness(albumLink);
  renderGallery([selected],[album]);
  const grid=roots.get('#photo-grid'), caption=roots.get('#lightbox-caption');
  const lightbox=roots.get('#lightbox'), next=roots.get('#lightbox-next'), prev=roots.get('#lightbox-prev');
  const opener=grid.children[23];
  await opener.emit('click');
  assert.equal(lightbox.open,true);
  assert.match(caption.textContent,/24 \/ 25$/);
  await next.emit('click');
  assert.match(caption.textContent,/25 \/ 25$/);
  assert.equal(next.getAttribute('aria-disabled'),'true');
  assert.equal(grid.children.length,24);
  await prev.emit('click');
  assert.match(caption.textContent,/24 \/ 25$/);
  await lightbox.emit('keydown',{key:'ArrowLeft',preventDefault(){}});
  assert.match(caption.textContent,/23 \/ 25$/);
  await lightbox.close();
  assert.equal(opener.focused,true);
});

test('featured projects use approved portfolio data and retain fallbacks for missing films',()=>{
  const {renderFeatured,createElement,lists}=playerHarness();
  const image=id=>Object.assign(createElement('img'),{dataset:{projectImage:id}});
  const cover=image('bob'),late=image('late'),unavailable=image('fwb');
  const barnLink={dataset:{filmLink:'bob'},href:'#films'};
  const fallback={dataset:{filmLink:'fwb'},href:'#films'};
  lists.set('[data-project-image]',[cover,late,unavailable]);
  lists.set('[data-film-link]',[barnLink,fallback]);
  renderFeatured({
    photos:[{id:'late',src:'https://photos.smugmug.com/late.jpg'}],
    videos:[{id:'bob',src:'https://videos.smugmug.com/bob.mp4',poster:'https://photos.smugmug.com/bob.jpg'}],
  });
  assert.equal(cover.getAttribute('src'),'https://photos.smugmug.com/bob.jpg');
  assert.equal(late.getAttribute('src'),'https://photos.smugmug.com/late.jpg');
  assert.equal(unavailable.getAttribute('src'),null);
  assert.equal(barnLink.href,'#film-bob');
  assert.equal(fallback.href,'#films');
});
