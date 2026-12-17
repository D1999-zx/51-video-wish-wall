const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const paths=[__dirname,path.resolve(path.dirname(process.execPath),'../node_modules')];
const {chromium}=require(require.resolve('playwright',{paths}));
const file=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'index.html'))).href;
const {wishes,articles}=require('./src/content.json');
let checks=0;
function check(value,reason) { assert.ok(value,reason); checks++; }
async function run(browser) {
  const errors=[];
  const p=await browser.newPage({offline:true,locale:'zh-CN',isMobile:true,hasTouch:true,viewport:{width:390,height:844},reducedMotion:'reduce'});
  p.setDefaultTimeout(3500);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(r.url().startsWith('http')) errors.push(r.url());});
  const l=s=>p.locator(s);
  const text=async s=>l(s).first().innerText();
  const tap=async s=>l(s).first().tap();
  const act=async (name,id)=>tap(`[data-act="${name}"]${id===undefined?'':`[data-id="${id}"]`}`);
  const visible=async s=>l(s).first().waitFor();
  const closed=async()=>l('.sheet').waitFor({state:'hidden'});
  const close=async()=>{ await act('close'); await closed(); };
  const inspectPanels=async()=>{
    await act('rules');
    assert.deepEqual(await l('.sheet h3').allTextContents(),['发布心愿','有偿投稿']);
    check((await text('.sheet')).includes('10 至 120'),'rules');
    await layout('rules'); await close();
    await act('reward','w1');
    check((await text('.sheet')).includes('现金奖励'),'paid contribution');
    check(await l('.sheet-body button').count()===1 && await l('.sheet-body [data-act=copyAccount]').isVisible(),'only contact copy remains');
    check(!(await text('.sheet')).includes('整理投稿文案'),'no pitch editor');
    await layout('paid contribution'); await close();
  };
  const back=async target=>{await tap('.subhead [data-act=back]');await visible(target);};
  const layout=async label=>{
    const faults=await p.evaluate(async()=>{
      const result=[];
      if(document.documentElement.scrollWidth>window.innerWidth+1) result.push('page');
      await Promise.all([...document.images].map(i=>i.decode()));
      for (const el of document.querySelectorAll('#scroll,#app,.shortcuts,.search-row,.wall-entry,#homeSearch,.search-box,.tiles,.sheet-body,.filters,.author,.dock,.actions,.title,.choices,.primary,.story,.editor,.nickname,.byline,.response,.reader')) {
        if(el.clientWidth && el.scrollWidth>el.clientWidth+1 && !el.classList.contains('byline')) result.push(el.className);
      }
      const a=document.querySelector('.melon')?.getBoundingClientRect();
      const b=document.querySelector('.hero p')?.getBoundingClientRect();
      if(a && b && a.left<b.right-6) result.push('subtitle');
      return result;
    });
    check(!faults.length,label+' overflow: '+faults.join(','));
  };
  const sizes=[[320,568],[360,740],[375,812],[390,844],[414,896],[430,932],[768,1024],[1366,768],[1440,960],[844,390]];
  await p.goto(file); await visible('.wall-entry');
  check(await text('.wall-entry')==='心愿墙' && await l('.wall-entry').count()===1,'single wall entrance');
  for(const [width,height] of sizes) {
    await p.setViewportSize({width,height}); await layout(width+' home');
    const entry=await l('.wall-entry').boundingBox(), box=await l('.search-box').boundingBox(), submit=await l('#homeSearch [type=submit]').boundingBox();
    check(entry.x+entry.width<box.x && Math.abs(entry.y-box.y)<1 && entry.height===box.height && box.x+box.width<=submit.x+1 && submit.x+submit.width<=width+1,width+' entrance left of search');
    await act('openWall'); await visible('.wish');
    await tap('.brandrow [aria-label="返回首页"]'); await visible('.wall-entry');
  }
  await p.setViewportSize({width:390,height:844});
  await act('channel','会员精选'); check(await text('.feed-heading h1')==='会员精选','member picks');
  await act('channel','往期'); check(await text('.feed-heading h1')==='往期','past issues');
  await act('channel','推荐'); await visible('.lead');
  await act('checkin'); check(await text('#toast')==='签到成功','check in');
  await act('checkin'); check(await text('#toast')==='今天已经签到啦','no repeat check in');
  await l('[name=keyword]').fill('吉他'); await tap('#homeSearch [type=submit]');
  check(await l('.tile').count()===1 && await text('.tile strong')===articles[5].title,'home search');
  await tap('.tile'); await visible('.reader'); check(await text('.reader .story-link')==='返回首页','home article');
  await back('.homepage'); await act('openWall'); await visible('.wish');
  check(await l('[name=query]').inputValue()==='','home and wall queries separate');
  await l('[name=query]').fill('no matches'); await act('reset'); await visible('.wish');
  await p.goBack(); await visible('.homepage');
  check(await l('[name=keyword]').inputValue()==='吉他' && await l('.tile').count()===1,'return restores search');
  await act('clearHome'); await visible('.lead');
  await l('#scroll').evaluate(el=>el.scrollTop=210);
  await act('openWall'); await visible('.wish'); await p.keyboard.press('Escape'); await visible('.homepage');
  check(await l('#scroll').evaluate(el=>el.scrollTop)===210,'return restores scroll');
  await act('openWall'); await visible('.wish');
  check(await l('.wish').count()===4,'4 wishes per page');
  check(await l('.author button').count()===0,'list authors have no social actions');
  check(await text('.title')===wishes[0].title,'hot order');
  for (const [width,height] of sizes) {
    await p.setViewportSize({width,height}); await layout(width+' list');
    check(await l('.dock button').count()===1 && await text('.dock button')==='发布心愿',width+' single publish button');
    const dock=await l('.dock').boundingBox(), compose=await l('.compose').boundingBox();
    check(Math.abs(compose.x+compose.width/2-dock.x-dock.width/2)<1 && compose.height>=44 && compose.y+compose.height<=height,width+' centered and visible');
    await act('publish'); await visible('#wishText'); await layout(width+' publish');
    await l('#publishForm button[type=submit]').scrollIntoViewIfNeeded();
    const box=await l('#publishForm button[type=submit]').boundingBox();
    check(box.y+box.height<=height+1,width+' submit accessible'); await close();
  }
  await p.setViewportSize({width:390,height:844});
  await inspectPanels();
  await act('like','w1'); check(await text('[data-id=w1].vote')==='129','wish like');
  await act('like','w1-0');check(await text('[data-id=w1-0]')==='27','comment like');
  await p.reload(); await visible('.title'); check(await text('[data-id=w1].vote')==='129','saved likes');
  await act('like','w1'); check(await text('[data-id=w1].vote')==='128','unlike');
  await act('detail','w1');await visible('.discussion');
  await inspectPanels();
  check(await text('.author strong')===wishes[0].name && await l('.author button').count()===0,'named author is display only');
  await act('reply');await visible('#replyForm');await layout('reply');
  await l('[name=comment]').fill('   ');check(await l('#replyForm button').isDisabled(),'reject whitespace');
  await l('[name=comment]').fill('也想看幕后换场的花絮。'); await tap('#replyForm button');await visible('.pending');
  check((await text('.pending')).includes('仅自己可见'),'private pending');
  check((await text('.discussion h2')).includes('3'),'no new public comments');
  const stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('51-wish-app-v1')));
  const previous=await stored();
  check(!('following' in previous),'new data has no following list');
  await p.evaluate(data=>localStorage.setItem('51-wish-app-v1',JSON.stringify(data)),{...previous,following:[wishes[0].name]});
  await p.reload();await visible('.pending');check(await text('[data-id=w1-0]')==='27','persisted comment like');
  assert.deepEqual(await stored(),previous,'only legacy following list removed');
  check(!(await text('.detail')).includes('关注') && await l('[data-act=follow]').count()===0,'no legacy follow state in detail');
  await back('.wish');await act('stage',2);check(await l('.stage2').count()===4,'only fulfilled');
  await act('detail','w2');await visible('.detail');check(await l('.story').count()===3,'three stories');await layout('fulfilled');
  for (const id of [1,11,19]) {
    await act('article',id);await visible('.reader');check(await text('.reader h2')===articles[id].title,'linked article '+id);await layout('article '+id);await back('.detail');
  }
  await back('.wish');check(await text('.selected')==='已圆梦','filter restored');
  await act('stage',3);await act('detail','w4');await visible('.closed');
  check(await l('.write').count()===0 && await l('.reward').count()===0,'closed for replies');
  check((await text('.end-note')).includes('已结束'),'closing note');await back('.wish');
  await act('stage',1);check(await l('.stage1').count()===4,'open only');
  await act('stage',0);await act('sort');await act('choose','new');await closed();
  check(await text('.title')===wishes[6].title,'new order');
  await act('sort');await act('choose','hot');await closed();
  await act('page',2);check(await text('.title')===wishes[4].title,'paging ahead');
  await l('#pageNum').selectOption('5');check(await text('.title')===wishes[16].title,'page jump');
  await act('page',4);check(await text('.title')===wishes[12].title,'paging back');
  await l('[name=query]').fill('瓜友阿茶');check(await l('.wish').count()===1,'search author');
  await l('[name=query]').fill('跨年晚会');check(await text('.title')===wishes[0].title,'search title');
  await l('[name=query]').fill('大剧院冬日音乐会');await visible('.empty');
  check(await l('[data-act=publish]').count()===1,'empty results use footer');await act('publish');
  check(await l('#wishText').inputValue()==='大剧院冬日音乐会','empty search preset');
  const submit='#publishForm button[type=submit]';
  await l('#wishText').fill('123456789'); check(await l(submit).isDisabled(),'9 characters');
  await l('#wishText').fill('1234567890'); check(await l(submit).isEnabled(),'10 characters');
  await l('#wishText').fill('音'.repeat(121)); check((await l('#wishText').inputValue()).length===120,'cap at 120');
  const title='想看大剧院冬日音乐会的完整花絮';
  await l('#wishText').fill(title);await tap('.choices label:nth-child(2)');await tap('[name=anon]');
  check(await l('.nickname').isHidden(),'anonymous nickname hidden');await close();
  await act('publish');check(await l('#wishText').inputValue()===title && await l('[name=anon]').isChecked(),'draft restored');
  await tap(submit);await closed();await visible('.wish');check(await text('.title')===title && await text('.byline strong')==='匿名','published anonymously');
  check(await text('.sort')==='最新' && await text('.selected')==='全部','return to latest after publishing');
  check(await l('[data-act=mine],[data-act=mytab],[data-act=wall]').count()===0,'no bottom tabs');
  await l('[name=query]').fill('明星曝光');check(await text('.title')===title,'search type');await act('clear');
  await act('publish');const longTitle='想找一个电影的故事 <b>不是标签</b> '+'a'.repeat(110);
  await l('#wishText').fill(longTitle);await l('[name=nickname]').fill('我自己的昵称'); await tap(submit); await closed();
  await p.reload();await visible('.wish');check(await text('.byline strong')==='我自己的昵称','named wish persisted');
  check((await text('.title')).includes('<b>不是标签</b>') && !(await l('.title b').count()),'display input as text');
  await p.setViewportSize({width:320,height:568});await layout('long text list');await tap('.title');await visible('.detail');await layout('long text detail');
  await back('.wish'); await tap('.brandrow .tool'); await visible('.homepage');
  check(await l('.wall-entry').isVisible(),'published wish keeps homepage in history');
  check(!errors.length,errors.join('\n')); console.log(`${checks} checks passed; offline; no page errors.`);
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  try { await run(browser); } finally { await browser.close(); }
})();
