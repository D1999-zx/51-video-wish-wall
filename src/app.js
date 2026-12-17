const $ = selector => document.querySelector(selector);
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const letters = s => Array.from(s);
const stages = ['全部','征集中','已圆梦','已结束'];
const types = ['社会热门','明星曝光','网黄新作','成人短剧'];
const size = 4;
const STORAGE = '51-wish-app-v1';
const app = $('#app'), modal = $('#modals');
const keyOf = (w,n) => w.id+'-'+n;
const seed = {mine:[],likes:['w3'],pending:[],following:[],draft:null};
let db = {...seed};
try {
  const data = JSON.parse(localStorage.getItem(STORAGE));
  if(data && ['mine','likes','pending','following'].every(k=>Array.isArray(data[k]))) db = data;
} catch {}
let toastTimer;
function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>el.classList.remove('on'),2100);
}
function save(change) {
  db = {...db,...change};
  try { localStorage.setItem(STORAGE,JSON.stringify(db)); return true; }
  catch { toast('浏览器未允许存储，记录仅本次有效'); return false; }
}
function icon(name,px=20,weight=1.9) {
  const shapes = content.icons[name].map(([tag,props])=>`<${tag} ${Object.entries(props).map(([k,v])=>`${k}="${v}"`).join(' ')}/>`).join('');
  return `<svg class="icon i-${name}" aria-hidden="true" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round">${shapes}</svg>`;
}
const pic = (key,cls='') => `<img class="${cls}" alt="" draggable="false" src="${content.images[key]}">`;
const button = (act,body,cls='',id='',attr='') => `<button type="button" class="${cls}" data-act="${act}" data-id="${esc(id)}" ${attr}>${body}</button>`;
const tool = (act,name,label,cls='',id='',px=22) => button(act,icon(name,px),'tool '+cls,id,`aria-label="${label}" title="${label}"`);
const toggle = (list,v) => list.includes(v) ? list.filter(x=>x!==v) : [...list,v];
const all = () => [...db.mine,...content.wishes];
const getWish = id => all().find(w=>w.id===id);
const count = (key,n) => n+Number(db.likes.includes(key));
const stamp = w => w.created || (Date.now()-w.hours*3600000);
function age(w) {
  const m = Math.max(0,Math.floor((Date.now()-stamp(w))/60000));
  return m<1?'刚刚':m<60?`${m}分钟前`:m<1440?`${Math.floor(m/60)}小时前`:m<2880?'昨天':`${Math.floor(m/1440)}天前`;
}
$('#status').innerHTML = `<strong>9:41</strong><i></i><span>${icon('Signal',17,3.1)}${icon('Wifi',17,2.8)}<b></b></span>`;
const home = {view:'home',channel:'推荐',keyword:'',scroll:0,depth:0};
const wall = {view:'wall',stage:0,sort:'hot',query:'',page:1,scroll:0};
const restore = saved => saved?.view==='mine' ? {...home} : {...home,...saved};
let state = restore(history.state);
let returnFocus;
let afterBack;
const scrollTop = () => $('#scroll')?.scrollTop || 0;
// Some mobile browsers shrink only the visual viewport when the keyboard opens.
function fitKeyboard() {
  const viewport=window.visualViewport;
  const keyboard=viewport && viewport.scale===1 && innerHeight-viewport.height>100;
  document.body.style.height=keyboard?`${viewport.height}px`:'';
  if(keyboard && document.activeElement.matches('input,textarea')) {
    document.activeElement.scrollIntoView({block:'nearest'});
  }
}
window.visualViewport?.addEventListener('resize',fitKeyboard);
const remember = change => {
  state = {...state,...change};
  history.replaceState(state,'');
};
function visit(next) {
  remember({scroll:scrollTop()});
  state = {...state,scroll:0,...next,depth:state.depth+1};
  history.pushState(state,'');
  render();
}
function back(next) {
  if(state.depth) { afterBack=next; history.back(); }
  else { remember(home); render(); next?.(); }
}
window.addEventListener('popstate',e=>{
  const closeOnly=!!state.sheet && !e.state?.sheet;
  state = restore(e.state);
  if(closeOnly) { hideSheet(); returnFocus?.focus({preventScroll:true}); }
  else render();
  const callback=afterBack;
  afterBack=null;
  callback?.();
});
history.scrollRestoration='manual';
const head = (title,right='') => `<header class="subhead">${tool('back','ChevronLeft','返回','','',26)}<h1>${title}</h1>${right}</header>`;
const collections = {
  '推荐':[0,4,2,5,7,1,14,6,11,16,19],
  '会员精选':[2,0,14,17,6,19,5],
  '往期':[10,11,12,14,15,16,17,19]
};
function frontPage() {
  const {channel,keyword}=state;
  const searching=!!keyword;
  const featured=channel==='推荐' && !searching;
  const ids=searching ? Object.keys(content.articles).filter(id=>{
    const {title,author}=content.articles[id];
    return (title+' '+author).toLowerCase().includes(keyword.toLowerCase());
  }) : collections[channel];
  const tile=(id,lead=false)=>{
    const {title,cover,author}=content.articles[id];
    const label=lead?`<small>${icon('Sparkles',14)}今日精选</small>`:`<small>${esc(author)}</small>`;
    return button('article',`${pic(cover)}<strong>${esc(title)}</strong>${label}`,lead?'lead':'tile',id);
  };
  const heading=searching?`搜索结果 · ${ids.length}`:featured?'热门推荐':channel;
  return `<main id="scroll" class="homepage">
    <header class="masthead">
      <div class="shortcuts"><img src="${content.images.brand}" alt="51视频">
        ${button('channel','会员精选','member','会员精选')}
        ${button('checkin',pic('checkin'),'shortcut','','aria-label="签到"')}
        ${button('channel',pic('archive'),'shortcut','往期','aria-label="往期"')}
      </div>
      <div class="search-row">
        ${button('openWall',icon('Heart',17,2.2)+'心愿墙','wall-entry')}
        <form id="homeSearch" role="search"><div class="search-box">${icon('Search',19,2.4)}<input type="search" name="keyword" autocomplete="off" aria-label="搜索首页内容" placeholder="输入你想搜索的内容" value="${esc(keyword)}" maxlength="120" enterkeyhint="search">${tool('clearHome','CircleX','清空搜索','','',16)}</div><button type="submit">搜索</button></form>
      </div>
    </header>
    ${featured?tile(ids[0],true):''}
    <div class="feed-heading"><h1>${featured?icon('Flame',20):''}${heading}</h1>${featured?'':button('channel','返回推荐','text-link','推荐')}</div>
    ${ids.length?`<div class="tiles">${ids.slice(featured?1:0).map(id=>tile(id)).join('')}</div>`:`<div class="empty">${pic('empty')}<h3>没有找到“${esc(keyword)}”相关的内容</h3></div>`}
  </main>`;
}
function showChannel(channel,keyword='') {
  remember({channel,keyword,scroll:0});
  render();
}
function banner() {
  return `<header class="banner">
    <div class="brandrow">${tool('back','ChevronLeft','返回首页','','',25)}<div class="logo"><b>51</b>视频</div>${button('rules',icon('CircleHelp',15)+'心愿规则','rules')}</div>
    <div class="hero"><h1>求瓜<span>心愿墙</span></h1><p>写下想看的瓜，等瓜友来圆梦</p>${pic('melon','melon')}</div>
    <form id="searchForm" role="search">${icon('Search',18,2.2)}<input type="search" autocomplete="off" aria-label="搜索心愿" name="query" placeholder="搜搜有没有人提过你想看的瓜" maxlength="120" value="${esc(state.query)}" enterkeyhint="search">
    <div class="search-actions" ${state.query?'':'hidden'}>${tool('clear','CircleX','清空搜索','','',17)}<button type="submit">搜索</button></div></form>
  </header>`;
}
function filters() {
  return `<nav class="filters" aria-label="心愿状态">
    ${stages.map((name,i)=>button('stage',name,i===state.stage?'selected':'',i,`aria-pressed="${i===state.stage}"`)).join('')}
    ${button('sort',icon('ArrowDownWideNarrow',16,2.1)+(state.sort==='hot'?'最热':'最新'),'sort','','aria-label="心愿排序"')}
  </nav>`;
}
function heart(key,n,small=false) {
  const on = db.likes.includes(key);
  const label = (on?'取消点赞':'点赞')+(small?'评论':'心愿');
  return button('like',icon('Heart',small?14:19)+`<span>${count(key,n)}</span>`,'vote'+(small?' small':''),key,`data-base="${n}" aria-pressed="${on}" aria-label="${label} ${count(key,n)}" title="${label}"`);
}
function avatar(name,image) {
  return image ? pic(image,'avatar') : `<span class="avatar ${name==='匿名'?'anonymous':'self'}">${name==='匿名'?icon('UserRound',21,2.2):esc(letters(name)[0])}</span>`;
}
function author(w,full=false) {
  const followed = db.following.includes(w.name);
  const follow = full && w.name!=='匿名' && !w.created ? button('follow',followed?'已关注':icon('Plus',13,2.4)+'关注','follow',w.id,`aria-pressed="${followed}"`):'';
  return `<div class="author">${avatar(w.name,w.avatar)}<div class="byline"><strong>${esc(w.name)}</strong><small>${age(w)}${w.type?' · '+esc(w.type):''}</small></div>${follow}
    <span class="badge stage${w.stage}">${icon(['','Flame','CircleCheck','Clock3'][w.stage],13,2.2)}${stages[w.stage]}</span></div>`;
}
function highlights(w) {
  if(!w.comments.length) return '';
  const top = w.comments.map(([name,text,n],i)=>({name,text,n,key:keyOf(w,i)}))
    .sort((a,b)=>count(b.key,b.n)-count(a.key,a.n)).slice(0,2);
  return `<div class="highlights">${top.map(({name,text,n,key},i)=>`<div>${button('comments',`<em class="rank r${i}">${i?'热门':'神评'}</em><span><b>${esc(name)}：</b>${esc(text)}</span>`,'quote',w.id)}${heart(key,n,true)}</div>`).join('')}</div>`;
}
const reward = w => button('reward',icon('Send',16,2)+'有偿投稿','reward',w.id);
function actions(w) {
  const first = w.stage===1 ? reward(w) : w.stage===2 ? button('detail',icon('BookOpen',16)+'圆梦内容 · '+w.articles.length+' 篇','story-link',w.id) : '<small>征集已结束</small>';
  return `<div class="actions">${first}${button('comments',icon('MessageCircle',19)+(w.comments.length|| (w.stage===3?'0':'抢首评')),'chat',w.id,'aria-label="查看全部评论 '+w.comments.length+'"')}${heart(w.id,w.base)}</div>`;
}
function related(w,full) {
  if(w.stage===3 && w.note) return `<p class="end-note">${esc(w.note)}</p>`;
  if(w.stage!==2) return '';
  return `<section class="linked">${full?`<h2>圆梦内容 <small>${w.articles.length} 篇</small></h2>`:''}${w.articles.slice(0,full?3:1).map(id=>{
    const article=content.articles[id];
    return button('article',`${pic(article.cover)}<span>${esc(article.title)}</span>${icon('ChevronRight',16)}`,'story',id);
  }).join('')}</section>`;
}
function card(w) {
  return `<article class="wish" data-wish="${w.id}">${author(w)}<h2>${button('detail',esc(w.title),'title',w.id)}</h2>
    ${related(w,false)}${highlights(w)}${actions(w)}</article>`;
}
function results() {
  const items=all();
  const query=state.query.trim().toLowerCase();
  const now=Date.now();
  const when=w=>w.created || now-w.hours*3600000;
  return items.filter(w=>(!state.stage || state.stage===w.stage) && [w.title,w.name,w.type].some(t=>t?.toLowerCase().includes(query)))
    .sort((a,b)=>(state.sort==='hot'? count(b.id,b.base)-count(a.id,a.base) : 0) || when(b)-when(a));
}
function empty() {
  const text=state.query?`没有找到“${esc(state.query)}”相关的心愿`:'暂无这类心愿';
  return `<div class="empty">${pic('empty')}<h3>${text}</h3>${button('reset','查看全部心愿','text-link')}</div>`;
}
function listBody() {
  const items=results(), pages=Math.ceil(items.length/size);
  if(!items.length) return empty();
  const current=Math.max(1,Math.min(state.page,pages));
  const pager=pages>1?`<nav class="pager" aria-label="心愿翻页">${button('page',icon('ChevronLeft',17)+'上一页','',current-1,current===1?'disabled':'')}
    <label>${current} / ${pages}${icon('ChevronDown',14)}<select aria-label="跳转页码" id="pageNum">${Array.from({length:pages},(_,i)=>`<option value="${i+1}" ${current===i+1?'selected':''}>第 ${i+1} 页</option>`).join('')}</select></label>
    ${button('page','下一页'+icon('ChevronRight',17),'',current+1,current===pages?'disabled':'')}</nav>`:'';
  return `${state.query?`<p class="found">找到 ${items.length} 条心愿</p>`:''}${items.slice((current-1)*size,current*size).map(card).join('')}${pager}`;
}
function list() {
  return `<main id="scroll" class="feed">${banner()}${filters()}<div id="list">${listBody()}</div></main>
    <footer class="dock">${button('publish',icon('Plus',21,2.4)+'发布心愿','primary compose')}</footer>`;
}
function discussion(w) {
  const pending=db.pending.filter(c=>c.id===w.id);
  const comments=w.comments.map(([name,text,n],i)=>`<div class="comment">${avatar(name,['coast','flowers','train'][i%3])}<div><strong>${esc(name)}${!i?'<em class="rank r0">神评</em>':''}</strong><p>${esc(text)}</p></div>${heart(keyOf(w,i),n,true)}</div>`).join('');
  return `<section class="discussion"><h2>全部评论 <small>${w.comments.length}</small></h2>
    ${pending.map(c=>`<div class="comment pending">${avatar(c.name)}<div><strong>${esc(c.name)}</strong><span>审核中 · 仅自己可见</span><p>${esc(c.text)}</p></div></div>`).join('')}
    ${comments || (!pending.length?`<div class="no-replies">${w.stage===3?'暂无评论':'还没有评论，来抢首评吧'}</div>`:'')}
  </section>`;
}
function detail() {
  const w=getWish(state.id);
  if(!w) return `${head('心愿详情')}<main id="scroll">${empty()}</main>`;
  return `${head('心愿详情',tool('rules','CircleHelp','心愿规则'))}
    <main id="scroll" class="detail"><article class="intro">${author(w,true)}<h2>${esc(w.title)}</h2>
      ${related(w,true)}${w.stage===1?reward(w):''}</article>${discussion(w)}</main>
    <footer class="response">${w.stage===3?'<span class="closed">征集已结束，不再接收新评论</span>':button('reply',icon('PenLine',16)+'说两句…','write',w.id)}${heart(w.id,w.base)}</footer>`;
}
function reader() {
  const p=content.articles[state.article];
  return `${head(state.fromHome?'内容详情':'圆梦内容')}<main id="scroll" class="reader"><article><h2>${esc(p.title)}</h2><small>${esc(p.author)} · 51视频</small>${pic(p.cover)}${p.body.map(t=>`<p>${esc(t)}</p>`).join('')}</article>${button('back',icon('ChevronLeft',16)+(state.fromHome?'返回首页':'返回心愿'),'story-link')}</main>`;
}
function render() {
  hideSheet();
  $('#screen').classList.toggle('wall',state.view==='wall');
  $('#screen').classList.toggle('home',state.view==='home');
  const views={home:frontPage,wall:list,detail,article:reader};
  app.innerHTML=views[state.view]();
  const scroll=$('#scroll');
  scroll.scrollTop=state.scroll;
  if(state.toComments && $('.discussion')) {
    scroll.scrollTop=$('.discussion').offsetTop-10;
    remember({toComments:false,scroll:scroll.scrollTop});
  }
  if(state.sheet) showSheet();
}
function setList(change,showTop=false) {
  const scroll=$('#scroll');
  const top=showTop?0:Math.min(scroll.scrollTop,$('.banner')?.offsetHeight||0);
  remember({page:1,...change,scroll:top});
  $('.filters').outerHTML=filters();
  $('#list').innerHTML=listBody();
  scroll.scrollTop=top;
}
function publishForm() {
  const keyword=state.view==='wall'?state.query.trim():'';
  const draft=db.draft && (!keyword || db.draft.source===keyword)?db.draft:null;
  const text=draft?.text??keyword;
  return `<form id="publishForm">
    ${keyword?`<p class="source">来自搜索：${esc(keyword)}</p>`:''}
    <fieldset><legend>求瓜类型</legend><div class="choices">${types.map((t,i)=>`<label><input type="radio" name="type" value="${t}" ${(draft?.type||types[0])===t?'checked':''}><span>${t}</span></label>`).join('')}</div></fieldset>
    <label class="fieldname" for="wishText">想看什么瓜</label>
    <div class="editor"><textarea id="wishText" name="text" rows="4" aria-describedby="meter" placeholder="写下想看的内容或线索，至少 10 个字">${esc(text)}</textarea><div id="meter"><span></span><output></output></div></div>
    <label class="switchline">匿名提交<input type="checkbox" name="anon" role="switch" ${draft?.anon?'checked':''}></label>
    <label class="nickname" ${draft?.anon?'hidden':''}>昵称<input name="nickname" autocomplete="off" maxlength="20" placeholder="怎么称呼你" value="${esc(draft?.nickname??'瓜友小满')}" ${draft?.anon?'disabled':''}></label>
    <p class="hint">仅征集选题方向，请勿提交未经证实的爆料或他人隐私。</p>
    <button type="submit" class="primary wide" disabled>发布心愿</button>
  </form>`;
}
function validate(form) {
  const field=form.elements.text;
  const chars=letters(field.value);
  if(chars.length>120) field.value=chars.slice(0,120).join('');
  const n=letters(field.value.trim()).length;
  $('#meter output').textContent=n+' / 120';
  $('#meter span').textContent=n && n<10?`还差 ${10-n} 个字`:'至少 10 个字';
  $('#meter').classList.toggle('short',n>0&&n<10);
  form.querySelector('[type=submit]').disabled=n<10;
  return n>=10;
}
function keepDraft() {
  const form=$('#publishForm');
  if(!form) return;
  const {text,type,anon,nickname}=form.elements;
  const source=state.view==='wall'?state.query.trim():'';
  save({draft:text.value.trim() ? {text:text.value,type:type.value,anon:anon.checked,nickname:nickname.value,source} : null});
}
function replyForm() {
  return `<form id="replyForm"><div class="editor"><textarea name="comment" rows="4" maxlength="500" aria-label="评论内容" placeholder="说说你的想法，或补充一条线索…"></textarea><div><span>审核通过后公开</span><output>0 / 500</output></div></div>
    <label class="nickname">昵称<input name="nickname" maxlength="20" placeholder="怎么称呼你" value="瓜友小满"></label>
    <button type="submit" disabled class="primary wide">发送评论</button></form>`;
}
function rules() {
  return `<div class="steps">
    <section>${icon('PenLine')}<div><h3>发布心愿</h3><p>用 10 至 120 个字写清想看的内容，可以匿名。请尊重他人隐私，不传播未经核实的消息。</p></div></section>
    <section>${icon('Send')}<div><h3>有偿投稿</h3><p>征集期间可向编辑提供有权使用的素材。稿件通过审核后有机会获得现金奖励。</p></div></section>
  </div>${button('close','知道了','primary wide')}`;
}
function rewardInfo(w) {
  return `<p class="source">${esc(w.title)}</p><div class="steps">
    <section>${icon('FileText')}<div><h3>整理投稿材料</h3><p>写明时间、背景与经过，附上可核验的公开来源。图片和视频需有使用权，请勿泄露他人隐私。</p></div></section>
    <section>${icon('Send')}<div><h3>联系编辑</h3><p>在 Telegram 核对投稿联系人后，自行发送材料。</p>
    ${button('copyAccount','@ningzhi001 '+icon('Copy',15),'text-link','','aria-label="复制投稿联系人"')}</div></section>
    <section>${icon('BadgeCheck')}<div><h3>等待审核</h3><p>投稿过审后可获现金奖励，具体金额以编辑审核结果为准。</p></div></section>
    </div>`;
}
function openSheet(sheet,target) {
  returnFocus=document.activeElement;
  remember({scroll:scrollTop()});
  state={...state,sheet,target,depth:state.depth+1};
  history.pushState(state,'');
  showSheet();
}
function hideSheet() {
  modal.hidden=true;
  modal.innerHTML='';
  app.inert=false;
}
function showSheet() {
  const w=getWish(state.target);
  const panels={
    rules:['心愿规则',rules],publish:['发布吃瓜心愿',publishForm],reply:['写评论',replyForm],
    reward:['有偿投稿',()=>rewardInfo(w)],
    sort:['心愿排序',()=>[['hot','Flame','最热'],['new','Clock3','最新']].map(([id,symbol,text])=>button('choose',icon(symbol,19)+text+(state.sort===id?icon('Check',19):''),'option',id,`aria-pressed="${state.sort===id}"`)).join('')]
  };
  if(!panels[state.sheet] || (['reward','reply'].includes(state.sheet) && !w)) { back(); return; }
  const [title,body]=panels[state.sheet];
  modal.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" tabindex="-1"><header><h2 id="sheetTitle">${title}</h2>${tool('close','X','关闭')}</header><div class="sheet-body">${body()}</div></section>`;
  app.inert=true;
  modal.hidden=false;
  if($('#publishForm')) validate($('#publishForm'));
  (state.sheet==='reply'?$('#replyForm textarea'):$('.sheet')).focus({preventScroll:true});
}
async function copyText(value) {
  try { await navigator.clipboard.writeText(value); }
  catch {
    const temp=document.createElement('textarea');
    temp.className='clipboard'; temp.value=value; modal.append(temp); temp.select();
    let ok=false;
    try { ok=document.execCommand('copy'); } catch {}
    temp.remove();
    if(!ok) return toast('无法自动复制，请长按选择文字');
  }
  toast('已复制到剪贴板');
}
function search(value) {
  const field=$('#searchForm input');
  if(field.value!==value) field.value=value;
  $('.search-actions').hidden=!value;
  setList({query:value},true);
}
document.addEventListener('click',e=>{
  if(e.target===modal) { back(); return; }
  const el=e.target.closest('[data-act]');
  if(!el) {
    const item=e.target.closest('[data-wish]');
    if(item && !window.getSelection()?.toString()) visit({view:'detail',id:item.dataset.wish});
    return;
  }
  const {act,id}=el.dataset;
  switch(act) {
    case 'back': case 'close': back(); break;
    case 'openWall': visit(wall); break;
    case 'channel': showChannel(id); break;
    case 'clearHome': showChannel(state.channel); $('#homeSearch input').focus(); break;
    case 'checkin': {
      const today=new Date().toDateString();
      if(db.checkin===today) toast('今天已经签到啦');
      else if(save({checkin:today})) toast('签到成功');
      break;
    }
    case 'reset': remember(wall); render(); break;
    case 'stage': setList({stage:Number(id)}); break;
    case 'choose': back(()=>setList({sort:id})); break;
    case 'page': setList({page:Number(id)}); break;
    case 'detail': case 'comments': visit({view:'detail',id,toComments:act==='comments'}); break;
    case 'article': visit({view:'article',article:id,fromHome:state.view==='home'}); break;
    case 'sort': case 'publish': case 'rules': case 'reward': case 'reply': openSheet(act,id); break;
    case 'clear': search(''); $('#searchForm input').focus(); break;
    case 'like': {
      save({likes:toggle(db.likes,id)});
      const wasKey=e.detail===0;
      el.outerHTML=heart(id,Number(el.dataset.base),el.classList.contains('small'));
      if(wasKey) document.querySelector(`[data-act="like"][data-id="${id}"]`)?.focus({preventScroll:true});
      break;
    }
    case 'follow': {
      const w=getWish(id); save({following:toggle(db.following,w.name)});
      $('.author').outerHTML=author(w,true); break;
    }
    case 'copyAccount': copyText('@ningzhi001'); break;
  }
});
document.addEventListener('input',e=>{
  const {target:t}=e;
  if(e.isComposing) return;
  if(t.name==='query') search(t.value);
  if(t.form?.id==='publishForm') {
    if(t.name==='text') validate(t.form);
    keepDraft();
  }
  if(t.name==='comment') {
    $('#replyForm output').textContent=t.value.length+' / 500';
    $('#replyForm button[type=submit]').disabled=!t.value.trim();
  }
});
document.addEventListener('compositionend',e=>e.target.dispatchEvent(new Event('input',{bubbles:true})));
document.addEventListener('change',e=>{
  const {target:t}=e;
  if(t.name==='anon') {
    t.form.elements.nickname.disabled=t.checked; $('.nickname').hidden=t.checked; keepDraft();
  }
  if(t.id==='pageNum') setList({page:Number(t.value)});
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  const form=e.target;
  const values=new FormData(form);
  const field=k=>String(values.get(k)||'').trim();
  const name=field('nickname')||'瓜友小满';
  if(form.id==='homeSearch') showChannel(state.channel,field('keyword'));
  if(form.id==='searchForm') { search(field('query')); form.elements.query.blur(); }
  if(form.id==='publishForm' && validate(form)) {
    const created=Date.now();
    const w={id:'u'+created,created,title:form.elements.text.value.trim(),name:values.has('anon')?'匿名':name,type:field('type'),base:0,stage:1,comments:[],articles:[]};
    form.querySelector('button[type=submit]').disabled=true;
    const saved=save({mine:[w,...db.mine],draft:null});
    back(()=>{remember({...wall,sort:'new'}); render(); if(saved) toast('心愿已发布');});
  }
  if(form.id==='replyForm') {
    const w=getWish(state.target);
    if(!w || w.stage===3 || !field('comment')) return;
    form.querySelector('button[type=submit]').disabled=true;
    const saved=save({pending:[{id:w.id,name,text:field('comment')},...db.pending]});
    back(()=>{remember({toComments:true}); render(); if(saved) toast('评论已提交，审核通过后公开');});
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && (state.sheet || state.view!=='home')) { e.preventDefault(); back(); }
  if(e.key==='Tab' && !modal.hidden) {
    const controls=[...modal.querySelectorAll('button:enabled,input:enabled,textarea')].filter(n=>n.getClientRects().length);
    const first=controls[0],last=controls.at(-1);
    if(e.shiftKey && (document.activeElement===first || document.activeElement===$('.sheet'))) {e.preventDefault();last.focus();}
    else if(!e.shiftKey && document.activeElement===last) {e.preventDefault();first.focus();}
  }
});
remember({});
render();
