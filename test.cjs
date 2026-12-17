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
  const back=async target=>{await tap('.subhead [data-act=back]');await visible(target);};
  const layout=async label=>{
    const faults=await p.evaluate(async()=>{
      const result=[];
      if(document.documentElement.scrollWidth>window.innerWidth+1) result.push('page');
      await Promise.all([...document.images].map(i=>i.decode()));
      for (const el of document.querySelectorAll('#scroll,#app,.sheet-body,.filters,.author,.dock,.actions,.title,.choices,.primary,.story,.editor,.nickname,.byline,.response,.reader')) {
        if(el.clientWidth && el.scrollWidth>el.clientWidth+1 && !el.classList.contains('byline')) result.push(el.className);
      }
      const a=document.querySelector('.melon')?.getBoundingClientRect();
      const b=document.querySelector('.hero p')?.getBoundingClientRect();
      if(a && b && a.left<b.right-6) result.push('subtitle');
      return result;
    });
    check(!faults.length,label+' overflow: '+faults.join(','));
  };
  await p.goto(file); await visible('.wish');
  check(await l('.wish').count()===4,'4 wishes per page');
  check(await text('.title')===wishes[0].title,'hot order');
  for (const [width,height] of [[320,568],[360,740],[375,812],[390,844],[414,896],[430,932],[768,1024],[1366,768],[1440,960],[844,390]]) {
    await p.setViewportSize({width,height}); await layout(width+' list');
    await act('publish'); await visible('#wishText'); await layout(width+' publish');
    await l('#publishForm button[type=submit]').scrollIntoViewIfNeeded();
    const box=await l('#publishForm button[type=submit]').boundingBox();
    check(box.y+box.height<=height+1,width+' submit accessible'); await close();
  }
  await p.setViewportSize({width:390,height:844});
  await act('rules'); check((await text('.sheet')).includes('10 至 120'),'rules'); await close();
  await act('like','w1'); check(await text('[data-id=w1].vote')==='129','wish like');
  await act('like','w1-0');check(await text('[data-id=w1-0]')==='27','comment like');
  await p.reload(); await visible('.title'); check(await text('[data-id=w1].vote')==='129','saved likes');
  await act('like','w1'); check(await text('[data-id=w1].vote')==='128','unlike');
  await act('reward','w1'); check((await text('.sheet')).includes('现金奖励'),'paid contribution');
  await act('pitch');check((await l('#pitch').inputValue()).includes(wishes[0].title),'pitch preset');await close();
  await act('detail','w1');await visible('.discussion');
  await act('follow');check(await text('.follow')==='已关注','follow');
  await act('reply');await visible('#replyForm');await layout('reply');
  await l('[name=comment]').fill('   ');check(await l('#replyForm button').isDisabled(),'reject whitespace');
  await l('[name=comment]').fill('也想看幕后换场的花絮。'); await tap('#replyForm button');await visible('.pending');
  check((await text('.pending')).includes('仅自己可见'),'private pending');
  check((await text('.discussion h2')).includes('3'),'no new public comments');
  await p.reload();await visible('.pending');check(await text('[data-id=w1-0]')==='27','persisted comment like');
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
  await act('wall');await l('[name=query]').fill('瓜友阿茶');check(await l('.wish').count()===1,'search author');
  await l('[name=query]').fill('跨年晚会');check(await text('.title')===wishes[0].title,'search title');
  await l('[name=query]').fill('大剧院冬日音乐会');await visible('.empty');await tap('.empty .primary');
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
  await act('mine');check(await text('.title')===title,'my wishes');await act('mytab',2);
  check((await text('.end-note')).includes('幕后换场'),'my replies');await act('mytab',1);
  check(await l('.wish').count()===2,'liked wishes and comments');await act('wall');await visible('.banner');
  await l('[name=query]').fill('明星曝光');check(await text('.title')===title,'search type');await act('clear');
  await act('publish');const longTitle='想找一个电影的故事 <b>不是标签</b> '+'a'.repeat(110);
  await l('#wishText').fill(longTitle);await l('[name=nickname]').fill('我自己的昵称'); await tap(submit); await closed();
  await p.reload();await visible('.wish');check(await text('.byline strong')==='我自己的昵称','named wish persisted');
  check((await text('.title')).includes('<b>不是标签</b>') && !(await l('.title b').count()),'display input as text');
  await p.setViewportSize({width:320,height:568});await layout('long text list');await tap('.title');await visible('.detail');await layout('long text detail');
  check(!errors.length,errors.join('\n')); console.log(`${checks} checks passed; offline; no page errors.`);
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  try { await run(browser); } finally { await browser.close(); }
})();
