const $ = selector => document.querySelector(selector);
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const letters = s => Array.from(s);
const stages = ['全部','征集中','已圆梦','已结束'];
const types = ['社会热门','明星曝光','网黄新作','成人短剧'];
const batchSize = 8;
const STORAGE = '51-wish-app-v1';
const app = $('#app'), modal = $('#modals');
const keyOf = (w,n) => w.id+'-'+n;
let db = {mine:[],likes:['w3'],pending:[],draft:null};
try {
  const data = JSON.parse(localStorage.getItem(STORAGE));
  if(data && ['mine','likes','pending'].every(k=>Array.isArray(data[k]))) {
    db = data;
    if('following' in db) {
      delete db.following;
      localStorage.setItem(STORAGE,JSON.stringify(db));
    }
  }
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
function age(w) {
  const m = w.created ? Math.max(0,Math.floor((Date.now()-w.created)/60000)) : w.minutes ?? w.hours*60;
  return m<1?'刚刚':m<60?`${m}分钟前`:m<1440?`${Math.floor(m/60)}小时前`:m<2880?'昨天':`${Math.floor(m/1440)}天前`;
}
$('#status').innerHTML = `<strong>9:41</strong><i></i><span>${icon('Signal',17,3.1)}${icon('Wifi',17,2.8)}<b></b></span>`;
const home = {view:'home',channel:'推荐',keyword:'',scroll:0,depth:0};
const wall = {view:'wall',stage:0,sort:'hot',query:'',limit:batchSize,scroll:0};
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
    ${tool('layout',state.single?'LayoutGrid':'AlignLeft',state.single?'切换为双列瀑布流':'切换为单列列表','','',18)}
  </nav>`;
}
function heart(key,n,small=false) {
  const on = db.likes.includes(key);
  const label = (on?'取消点赞':'点赞')+(small?'评论':'心愿');
  return button('like',icon('Heart',small?14:19)+`<span>${count(key,n)}</span>`,'vote'+(small?' small':''),key,`data-base="${n}" aria-pressed="${on}" aria-label="${label} ${count(key,n)}" title="${label}"`);
}
const portraits = new Map(Object.entries(content.commentAvatars));
for(const w of content.wishes) if(w.avatar) portraits.set(w.name,w.avatar);
function portrait(name,local) {
  const image=!local && portraits.get(name);
  return image ? pic(image,'avatar') : `<span class="avatar self">${esc(letters(name)[0])}</span>`;
}
function avatar(name,local=false) {
  if(name==='匿名') return `<span class="avatar anonymous">${icon('UserRound',21,2.2)}</span>`;
  return button('profile',portrait(name,local),'avatar-link',name,`data-local="${local}" aria-label="查看${esc(name)}的主页"`);
}
function author(w) {
  return `<div class="author">${avatar(w.name,!!w.created)}<div class="byline"><strong>${esc(w.name)}</strong><small>${age(w)}${w.type?' · '+esc(w.type):''}</small></div>
    <span class="badge stage${w.stage}">${icon(['','Flame','CircleCheck','Clock3'][w.stage],13,2.2)}${stages[w.stage]}</span></div>`;
}
function rankedComments(w) {
  // Keep the original keys so a change in rank never moves a like to a different comment.
  return w.comments.map((c,i)=>({...c,key:keyOf(w,i),replies:c.replies||[]}))
    .sort((a,b)=>b.replies.length-a.replies.length || a.minutes-b.minutes);
}
function highlights(w) {
  if(!w.comments.length) return '';
  const top=rankedComments(w).slice(0,3);
  return `<div class="highlights">${top.map(({name,text,likes,key})=>`<div>${button('comments',`<span><b>${esc(name)}：</b>${esc(text)}</span>`,'quote',w.id,`data-comment="${key}"`)}${heart(key,likes,true)}</div>`).join('')}</div>`;
}
const reward = w => button('reward',icon('Send',16,2)+'有偿投稿','reward',w.id);
function actions(w) {
  const first = w.stage===1 ? reward(w) : w.stage===2 ? button('detail',icon('BookOpen',16)+`<span>圆梦<span class="full-label">内容</span> · ${w.articles.length} 篇</span>`,'story-link',w.id) : '<small>征集已结束</small>';
  return `<div class="actions">${first}${button('comments',icon('MessageCircle',19)+w.comments.length,'chat',w.id,'aria-label="查看全部评论 '+w.comments.length+'"')}${heart(w.id,w.base)}</div>`;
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
function list() {
  return `<main id="scroll" class="feed">${banner()}${filters()}<div id="list"></div></main>
    <footer class="dock">${button('publish',icon('Plus',21,2.4)+'发布心愿','primary compose')}</footer>`;
}
// One-pixel grid rows let each card take its own height without reordering the DOM.
function sizeCards(cards) {
  const heights=cards.map(el=>Math.ceil(el.getBoundingClientRect().height)+10);
  cards.forEach((el,i)=>{el.style.gridRowEnd=`span ${heights[i]}`;});
}
const cardSizes=new ResizeObserver(entries=>sizeCards(entries.map(e=>e.target)));
let moreCards;
function stopFeed() {
  cardSizes.disconnect();
  moreCards?.disconnect();
}
function mountFeed() {
  const items=results(), list=$('#list');
  if(!items.length) {list.innerHTML=empty();return;}
  list.innerHTML=`${state.query?`<p class="found">找到 ${items.length} 条心愿</p>`:''}<div class="cards ${state.single?'single':'waterfall'}"></div><p class="feed-tail" role="status"></p>`;
  const grid=$('.cards'), tail=$('.feed-tail');
  function append(limit) {
    const start=grid.childElementCount;
    grid.insertAdjacentHTML('beforeend',items.slice(start,limit).map(card).join(''));
    if(!state.single) {
      const cards=[...grid.children].slice(start);
      sizeCards(cards);
      for(const el of cards) cardSizes.observe(el);
    }
    const done=grid.childElementCount===items.length;
    tail.textContent=done?'已显示全部心愿':'加载中…';
    if(!done) moreCards.observe(tail);
  }
  moreCards=new IntersectionObserver(entries=>{
    if(!tail.isConnected || !entries.some(entry=>entry.isIntersecting)) return;
    moreCards.unobserve(tail);
    remember({limit:grid.childElementCount+batchSize});
    append(state.limit);
  },{root:$('#scroll'),rootMargin:'0px 0px 180px'});
  append(state.limit||batchSize);
}
function thread(replies) {
  if(!replies.length) return '';
  return `<details class="thread"><summary>${replies.length} 条回复 ${icon('ChevronDown',14)}</summary>${replies.map(r=>`<div>${avatar(r.name)}<p><strong>${esc(r.name)}：</strong>${esc(r.text)}</p></div>`).join('')}</details>`;
}
function discussion(w) {
  const pending=db.pending.filter(c=>c.id===w.id);
  const comments=rankedComments(w).map(c=>`<div class="comment" id="comment-${c.key}">${avatar(c.name)}<div><strong>${esc(c.name)}</strong><small>${age(c)}</small><p>${esc(c.text)}</p>${thread(c.replies)}</div>${heart(c.key,c.likes,true)}</div>`).join('');
  return `<section class="discussion"><h2>全部评论 <small>${w.comments.length}</small></h2>
    ${pending.map(c=>`<div class="comment pending">${avatar(c.name,true)}<div><strong>${esc(c.name)}</strong><span>审核中 · 仅自己可见</span><p>${esc(c.text)}</p></div></div>`).join('')}
    ${comments || (!pending.length?'<div class="no-replies">暂无评论</div>':'')}
  </section>`;
}
function detail() {
  const w=getWish(state.id);
  if(!w) return `${head('心愿详情')}<main id="scroll">${empty()}</main>`;
  return `${head('心愿详情',tool('rules','CircleHelp','心愿规则'))}
    <main id="scroll" class="detail"><article class="intro">${author(w)}<h2>${esc(w.title)}</h2>
      ${related(w,true)}${w.stage===1?reward(w):''}</article>${discussion(w)}</main>
    <footer class="response">${w.stage===3?'<span class="closed">征集已结束，不再接收新评论</span>':button('reply',icon('PenLine',16)+'说两句…','write',w.id)}${heart(w.id,w.base)}</footer>`;
}
function profile() {
  const {user,local}=state;
  const wishes=(local?db.mine:content.wishes).filter(w=>w.name===user && w.name!=='匿名');
  const comments=[];
  // A local nickname can coincide with a sample user. Never mix their activity.
  if(!local) for(const w of content.wishes) {
    for(const c of rankedComments(w)) {
      if(c.name===user) comments.push({...c,w});
      for(const r of c.replies) if(r.name===user) comments.push({...r,w,parent:c.key});
    }
  }
  const likes=wishes.reduce((sum,w)=>sum+count(w.id,w.base),0)+comments.reduce((sum,c)=>sum+(c.key?count(c.key,c.likes):0),0);
  const section=state.section || (wishes.length?'wishes':'comments');
  const tab=(id,name,n)=>button('profileTab',`${name} <small>${n}</small>`,section===id?'selected':'',id,`aria-pressed="${section===id}"`);
  const rows=section==='wishes' ? wishes.map(w=>button('detail',`<span><small class="stage-text${w.stage}">${stages[w.stage]} · ${age(w)}</small><strong>${esc(w.title)}</strong></span>${icon('ChevronRight',18)}`,'activity',w.id))
    : comments.map(c=>button('comments',`<span><small>${c.parent?'回复':age(c)}</small><strong>${esc(c.text)}</strong><p>${esc(c.w.title)}</p></span>${icon('ChevronRight',18)}`,'activity',c.w.id,`data-comment="${c.parent||c.key}" ${c.parent?'data-expand="true"':''}`));
  return `${head('用户主页')}<main id="scroll" class="profile">
    <div class="profile-cover">${pic('sail')}</div>
    <section class="identity">${portrait(user,local)}<h2>${esc(user)}</h2><small>${icon('Heart',15)}获赞 ${likes}</small></section>
    <nav class="filters" aria-label="公开动态">${tab('wishes','心愿',wishes.length)}${tab('comments','评论',comments.length)}</nav>
    <section class="activities">${rows.join('')||`<div class="empty">${pic('empty')}<h3>暂无公开${section==='wishes'?'心愿':'评论'}</h3></div>`}</section>
  </main>`;
}
function reader() {
  const p=content.articles[state.article];
  return `${head(state.fromHome?'内容详情':'圆梦内容')}<main id="scroll" class="reader"><article><h2>${esc(p.title)}</h2><small>${esc(p.author)} · 51视频</small>${pic(p.cover)}${p.body.map(t=>`<p>${esc(t)}</p>`).join('')}</article>${button('back',icon('ChevronLeft',16)+(state.fromHome?'返回首页':'返回心愿'),'story-link')}</main>`;
}
function render() {
  stopFeed();
  hideSheet();
  $('#screen').classList.toggle('wall',state.view==='wall');
  $('#screen').classList.toggle('home',state.view==='home');
  const views={home:frontPage,wall:list,detail,profile,article:reader};
  app.innerHTML=views[state.view]();
  if(state.view==='wall') mountFeed();
  const scroll=$('#scroll');
  if(state.view==='detail') {
    for(const el of document.querySelectorAll('.thread')) el.open=state.expanded?.includes(el.closest('.comment').id);
  }
  scroll.scrollTop=state.scroll;
  if(state.toComments && $('.discussion')) {
    const target=state.comment && document.getElementById('comment-'+state.comment);
    if(target && state.expand) target.querySelector('.thread').open=true;
    scroll.scrollTop=(target||$('.discussion')).offsetTop-10;
    if(target) target.classList.add('target');
    remember({toComments:false,scroll:scroll.scrollTop});
  }
  if(state.sheet) showSheet();
}
function setList(change,showTop=false) {
  stopFeed();
  const scroll=$('#scroll');
  const top=showTop?0:Math.min(scroll.scrollTop,$('.banner')?.offsetHeight||0);
  remember({limit:batchSize,...change,scroll:top});
  $('.filters').outerHTML=filters();
  mountFeed();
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
  const link=(url,label=url)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  const contact='https://t.me/ningzhi001';
  return `<div class="submission">
    <p class="source">${esc(w.title)}</p>
    <h3>吃瓜投稿方法</h3>
    <p>通过电报（Telegram）联系编辑投稿：</p>
    <div class="contact">${icon('Send',17)}${link(contact)}${tool('copyAccount','Copy','复制投稿联系人','','',17)}</div>
    <ol>
      <li><strong>下载电报 App</strong><p>访问 ${link('https://telegram.org/')} 下载安装。如果网页打不开，可开启 VPN 后重试。</p></li>
      <li><strong>搜索投稿联系人</strong><p>在电报搜索框输入 ${link(contact,'@ningzhi001')}，核对联系人或群组的用户名。</p></li>
      <li><strong>发送投稿资料</strong><p>在${link(contact,'电报对话')}中直接发送给编辑，建议附上标题、图片及说明、视频资料和相关文案。</p></li>
    </ol>
    <p class="bonus">${icon('BadgeCheck',17)}稿件通过审核后可获现金奖励，金额以审核结果为准。</p>
    <p class="privacy">请只提交有权使用的素材，勿泄露他人隐私。</p>
    <p class="vpn">上网工具推荐：${link('https://51sptv.com/62034.html','蚂蚁加速器VPN')}</p>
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
  if(e.target.closest('.anonymous')) return;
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
    case 'layout': {
      const anchor=[...document.querySelectorAll('.wish')].find(item=>item.getBoundingClientRect().bottom>$('.filters').getBoundingClientRect().bottom);
      const offset=anchor?.getBoundingClientRect().top;
      const top=scrollTop();
      setList({single:!state.single,limit:state.limit});
      if(anchor && top>$('.banner').offsetHeight) {
        const item=document.querySelector(`[data-wish="${anchor.dataset.wish}"]`);
        if(item) $('#scroll').scrollTop+=item.getBoundingClientRect().top-offset;
      }
      break;
    }
    case 'profile': {
      if(id==='匿名') break;
      const expanded=[...document.querySelectorAll('.comment:has(.thread[open])')].map(c=>c.id);
      remember({expanded});
      visit({view:'profile',user:id,local:el.dataset.local==='true',section:null});break;
    }
    case 'profileTab': remember({section:id,scroll:0}); render(); break;
    case 'detail': case 'comments': visit({view:'detail',id,toComments:act==='comments',comment:el.dataset.comment,expand:!!el.dataset.expand,expanded:[]}); break;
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
    back(()=>{remember({toComments:true,comment:null}); render(); if(saved) toast('评论已提交，审核通过后公开');});
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && (state.sheet || state.view!=='home')) { e.preventDefault(); back(); }
  if(e.key==='Tab' && !modal.hidden) {
    const controls=[...modal.querySelectorAll('a[href],button:enabled,input:enabled,textarea')].filter(n=>n.getClientRects().length);
    const first=controls[0],last=controls.at(-1);
    if(e.shiftKey && (document.activeElement===first || document.activeElement===$('.sheet'))) {e.preventDefault();last.focus();}
    else if(!e.shiftKey && document.activeElement===last) {e.preventDefault();first.focus();}
  }
});
remember({});
render();
