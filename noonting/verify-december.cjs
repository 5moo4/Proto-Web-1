// Offline regression test; does not claim browser layout or remote HTTP coverage.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, 'seoulcalendar.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(script);
const data = vm.runInNewContext(script.split("    const grid=document")[0] + '\n({events,venueLinks,venueColors})', {Date});
const {events} = data;
const dayISO = day => '2026-12-' + String(day).padStart(2,'0');
const firstDay=dayISO(1), lastDay=dayISO(31), leadingBlanks=2, trailingBlanks=2;
const expectedOnDay = day => {
  const iso=dayISO(day);
  return Array.from(events.keys()).filter(index=>{
    const event=events[index];
    return (event.permanent || (event.start<=iso && iso<=event.finish)) && (!event.days || event.days.includes(day));
  });
};
for(const event of events){
  assert.equal(event.displayName,event.n.replace(/《[^》]*》/g,'').replace(/\s+/g,' ').trim());
  assert(event.displayName.length>0);
  assert(!/[《》]/.test(event.displayName));
}
// The colored official links are also the single venue legend.
assert(!html.includes('<div class="venue-legend"'));
const sourceBlock=html.match(/<div class="source-links"[\s\S]*?<\/div>/)[0];
const sourceLinks=[...sourceBlock.matchAll(/<a class="([^"]+)" href="([^"]+)"[^>]*>([^<]+)<\/a>/g)];
const venues=[...new Set(events.map(e=>e.venue))];
assert.equal(sourceLinks.length,16);
assert.equal(venues.length,16);
assert.equal(new Set(sourceLinks.map(([,c])=>c)).size,venues.length);
assert.equal(data.venueLinks['서울시립 북서울미술관'],'https://sema.seoul.go.kr/kr/visit/bukseoul');
assert.equal(data.venueLinks['서울시립 남서울미술관'],'https://sema.seoul.go.kr/kr/visit/namseoul');
assert(venues.includes('서울시주관 축제류'));
assert.equal(data.venueLinks['서울시립미술관 서소문본관'],'https://sema.seoul.go.kr/kr/visit/seosomun');
function luminance(hex){
  const rgb=hex.length===3 ? hex.replace(/./g,'$&$&') : hex;
  const [r,g,b]=rgb.match(/../g).map(pair=>{
    const s=parseInt(pair,16)/255;
    return s<=0.04045 ? s/12.92 : ((s+0.055)/1.055)**2.4;
  });
  return 0.2126*r+0.7152*g+0.0722*b;
}
const palette=new Map([...html.matchAll(/:is\(\.event,\.source-links a,\.feature\)\.(\w+)\{background:#([\da-f]+);color:#([\da-f]+)\}/gi)]
  .map(([,name,bg,fg])=>[name,[luminance(bg),luminance(fg)]]));
assert(html.includes('.feature p{color:inherit}'));
assert(html.includes('.side-rail{position:sticky;'));
assert(html.includes('.calendar:not(.month-mode) .calendar-scroll{display:none}'));
assert(html.includes('.calendar.month-mode #agendaList{display:none}'));
for(const venue of venues){
  const color=venue==='서울시주관 축제류'?'festival':data.venueColors[venue];
  assert(sourceLinks.some(([,c,url])=>c===color&&url.replaceAll('&amp;','&')===data.venueLinks[venue]),venue);
  assert(palette.has(color),'Shared event/link/detail color: '+venue);
  const levels=palette.get(color);
  const contrast=(Math.max(...levels)+0.05)/(Math.min(...levels)+0.05);
  assert(contrast>=4.5,'Text contrast below 4.5: '+venue+' '+contrast);
  assert(events.filter(event=>event.venue===venue).every(event=>event.c===color),venue);
}
const weekdayNames = '일월화수목금토';
// Independent Gregorian weekday arithmetic, not Date.getDay().
function weekday(iso) {
  let [y,m,d] = iso.split('-').map(Number);
  const t = [0,3,2,5,0,3,5,1,4,6,2,4];
  if (m < 3) y--;
  return (y + Math.floor(y/4) - Math.floor(y/100) + Math.floor(y/400) + t[m-1] + d) % 7;
}
const seen = new Set();
const weekdayKR = new Intl.DateTimeFormat('ko-KR', {timeZone:'Asia/Seoul',weekday:'short'});
const dayLabel = day => '12월 '+day+'일 ('+weekdayNames[weekday(dayISO(day))]+')';
for (const event of events) {
  const key = event.venue + event.n + event.start;
  assert(!seen.has(key), 'Duplicate: ' + key); seen.add(key);
  assert.equal(new URL(event.link).protocol, 'https:');
  assert(!event.link.includes('undefined'), event.n);
  assert.equal(event.hasDetailLink,event.link!==data.venueLinks[event.venue],event.n);
  if(event.permanent){
    assert.equal(event.start,null);
    assert.equal(event.finish,null);
    assert.equal(event.d,1);
    assert.equal(event.end,31);
    assert.equal(event.period,'상설 전시');
    assert.equal(event.actual.length,0);
    continue;
  }
  assert(event.start <= event.finish, event.n);
  assert(event.start <= lastDay && event.finish >= firstDay, event.n);
  assert.equal(event.period,event.start===event.finish?event.actual[0]:event.actual.join(' — '),event.n);
  if(event.category==='festival')assert(event.place && event.place!==event.venue,event.n);
  assert.equal(event.d,event.start<firstDay?1:Number(event.start.slice(-2)),event.n);
  assert.equal(event.end,event.finish>lastDay?31:Number(event.finish.slice(-2)),event.n);
  assert.equal(event.actual.length,2,event.n);
  for (const [i,iso] of [event.start,event.finish].entries()) {
    const date = new Date(iso + 'T00:00:00Z');
    assert.equal(date.toISOString().slice(0,10), iso);
    assert.equal(date.getUTCDay(), weekday(iso), iso);
    const intl = weekdayKR.format(date);
    assert.equal(intl, weekdayNames[weekday(iso)], iso);
    const [year,month,day]=iso.split('-').map(Number);
    const prefix=year===2026?'':year+'년 ';
    assert.equal(event.actual[i],prefix+month+'월 '+day+'일 ('+intl+')',event.n);
  }
  if (event.days) {
    assert(event.days.length>0 && new Set(event.days).size===event.days.length,event.n);
    for (const day of event.days) assert(Number.isInteger(day) && day>=event.d && day<=event.end,event.n);
  }
}
const anchors = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g)];
for (const [,href] of anchors) {
  if (href.startsWith('https:')) new URL(href);
  else assert(fs.existsSync(path.resolve(__dirname, href)), 'Missing local target: '+href);
}
assert(html.includes('<h1>12월의 눈팅</h1>'));
assert(html.includes('<h2>2026년 12월</h2>'));
assert(html.includes('aria-label="12월 달력'));
assert(!/10월의 눈팅|10월 달력|10월 자료|10월 일정/.test(html));
const byName = name => {
  const found=events.filter(e=>e.n===name);
  assert.equal(found.length,1,name);
  return found[0];
};
assert.equal(byName('서도호').c,'mmca');
assert.equal(events.filter(e=>e.permanent).length,1);
assert(byName('권진규의 영원한 집').permanent);
for(const [name,start,finish,venue,id] of [
  ["사운드는 언제나 살아있다","2026-12-10","2027-03-21","서울시립 북서울미술관",1597141],
  ["보편타당한 당신 ― 심이다은","2026-06-25","2027-04-11","서울시립 북서울미술관",1549929],
  ["권병준: 내 마음속에 너는","2026-06-11","2027-05-16","서울시립 북서울미술관",1538201],
  ["몸을 위한 간주곡 ― 소목장세미","2026-04-02","2027-05-30","서울시립 북서울미술관",1512457],
  ["적응의 역학","2026-12-09","2027-04-11","서울시립 남서울미술관",1614453],
  ["권진규의 영원한 집",null,null,"서울시립 남서울미술관",1174182]
]){
  const event=byName(name);
  assert.equal(event.venue,venue);
  assert.equal(event.category,'art');
  assert.equal(event.start,start);
  assert.equal(event.finish,finish);
  assert.equal(event.link,'https://sema.seoul.go.kr/kr/whatson/exhibition/detail?exNo='+id);
}
const market=byName('DDP 상생마켓: 크리스마스마켓');
assert.equal(market.link,'https://festival.seoul.go.kr/festival/main/festivalView.do?festacode=1001');
assert.equal(market.venue,'DDP');
assert.equal(market.category,'venue');
assert.equal(market.period,'12월 18일 (금) — 12월 20일 (일)');
assert(!events.some(e=>e.n.includes('서도호의 현장들')));
assert.equal(byName('아기상어 비밀 초대장: 비커밍 샤크').finish,'2027-03-01');
assert.equal(byName('제야의 종 타종행사').place,'보신각 일대');
assert.equal(byName('FWI 세계프로복싱 랭킹전').period,'12월 25일 (금)');
assert.equal(byName('서울콘 (SEOULCon)').period,'12월 29일 (화) — 2027년 1월 1일 (금)');
for(const [name,start,finish] of [
  ['강남아트 크리스마스 포토존','2026-12-11','2026-12-16'],
  ['2026 서울윈터페스티벌','2026-12-11','2027-01-31'],
  ['’25–’26 전쟁기념관 특별 사진전','2026-12-15','2027-02-28'],
  ['서울라이트 DDP 2026 겨울','2026-12-17','2026-12-31'],
  ['2026 서울아트쇼','2026-12-23','2026-12-27'],
  ['서울콘 (SEOULCon)','2026-12-29','2027-01-01'],
  ['제야의 종 타종행사','2026-12-31','2027-01-01'],
]){
  const event=byName(name);
  assert.equal(event.start,start,name);
  assert.equal(event.finish,finish,name);
}

// Minimal DOM for exercising the page's actual event/click/filter code.
class Element {
  constructor(tag='div') { this.tag=tag; this.children=[]; this.dataset={}; this.style={}; this.className=''; this.textContent=''; this.listeners={}; }
  append(child) { if(child.parentElement)child.parentElement.children=child.parentElement.children.filter(x=>x!==child);child.parentElement=this; this.children.push(child); }
  showModal() { this.open=true; }
  setAttribute(name,value) { (this.attributes??={})[name]=value; }
  getAttribute(name) { return this.attributes?.[name]??null; }
  replaceChildren() { this.children.forEach(c=>c.parentElement=null);this.children=[]; }
  close() { this.open=false;this.listeners.close?.(); }
  insertAdjacentHTML(position, markup) { const el=new Element(); el.className=markup.match(/class="([^"]+)"/)[1]; this.append(el); }
  get classList() { return {add:name=>{this.className+=' '+name},remove:name=>{this.className=this.className.split(/\s+/).filter(x=>x!==name).join(' ')}}; }
  addEventListener(name, handler) { this.listeners[name]=handler; }
  click() { this.onclick?.({preventDefault(){},stopPropagation(){}}); }
  focus() { this.focused=true; }
  scrollIntoView() { this.scrolled=true; }
}
function exercise(now, mobile, today) {
  const grid=new Element();
  const nodes=Object.fromEntries(['#calendar','#sideTitle','#sideDate','#feature h4','#feature','#feature p','#feature span','#period','#place','#officialLink','#resetFilters','.side','#detailDialog','#closeDetail'].map(key=>[key,key==='#calendar'?grid:new Element()]));
  const detailHome=new Element();detailHome.append(nodes['.side']);
  nodes['#agendaSearch']=new Element('input');nodes['#agendaSearch'].value='';
  nodes['#clearAgendaSearch']=new Element('button');
  for(const key of ['#previousDay','#nextDay','#goToday'])nodes[key]=new Element('button');
  nodes['#toggleSources']=new Element('button');nodes['#toggleSources'].setAttribute('aria-expanded','false');
  nodes['#sourceToggleText']=new Element();
  for(const key of ['.filters','#filterHome','#filterDialog','#filterDialogContent','#openFilters','#closeFilters','#filterStatus'])nodes[key]=new Element();
  for(const key of ['#mobileDate','#agendaList','#agendaTitle','#agendaCount','#toggleMobileView','.calendar','.mobile-agenda'])nodes[key]=new Element();
  nodes['#filterHome'].append(nodes['.filters']);
  const media={matches:mobile,addEventListener(name,handler){this.change=handler}};
  const window={scrollY:2400,scrollTo(options){this.scrollY=options.top}};
  const boxes=['venue','museum','art','festival'].map(value=>Object.assign(new Element('input'),{value,checked:true}));
  const flatten=el=>el.children.flatMap(child=>[child,...flatten(child)]);
  const has=(el,name)=>el.className.split(/\s+/).includes(name);
  function queryAll(selector) {
    if(selector==='.filters input') return boxes;
    const parts=selector.split(' ');
    const classes=parts.at(-1).split('.').filter(Boolean);
    return flatten(grid).filter(el=>classes.every(c=>has(el,c)) && (parts.length===1 || parts[0].split('.').filter(Boolean).every(c=>has(el.parentElement,c))));
  }
  const document={body:new Element('body'),createElement:tag=>new Element(tag),querySelectorAll:queryAll,querySelector:selector=>nodes[selector]||queryAll(selector)[0]||null};
  document.body.style.cssText='';
  class FixedDate extends Date { constructor(...args) { super(...(args.length?args:[now])); } }
  const sandbox={document,window,Date:FixedDate,Intl,matchMedia:()=>media};
  const runtimeEvents=vm.runInNewContext(script+'\nevents',sandbox);
  assert.equal(grid.children.length,35);
  const days=grid.children.slice(leadingBlanks,-trailingBlanks);
  assert.equal(days.length,31);
  assert(grid.children.slice(0,leadingBlanks).every(day=>has(day,'blank')));
  assert(grid.children.slice(-trailingBlanks).every(day=>has(day,'blank')));
  assert(days.every(day=>!has(day,'blank')));
  assert.deepEqual(days.filter(day=>has(day,'today-cell')).map(day=>Number(day.children[0].textContent)),today?[today]:[],now);
  assert(has(days[(today||1)-1],'chosen'),now);
  assert.equal(nodes['#mobileDate'].value,String(today||1),now);
  assert.equal(nodes['#agendaTitle'].textContent,dayLabel(today||1),now);
  assert.equal(nodes['#goToday'].disabled,!today,now);
  assert.equal(nodes['#toggleSources'].getAttribute('aria-expanded'),'false');
  nodes['#toggleSources'].click();
  assert.equal(nodes['#toggleSources'].getAttribute('aria-expanded'),'true');
  assert.equal(nodes['#sourceToggleText'].textContent,'접기 −');
  nodes['#toggleSources'].click();
  assert.equal(nodes['#toggleSources'].getAttribute('aria-expanded'),'false');
  assert.equal(nodes['#sourceToggleText'].textContent,'펼치기 ＋');
  assert.equal(nodes['#mobileDate'].children.length,31);
  nodes['#agendaSearch'].value='서 도 호';nodes['#agendaSearch'].listeners.input();
  assert.equal(nodes['#agendaList'].children.length,1);
  assert.equal(nodes['#agendaList'].children[0].children[1].textContent,'서도호');
  nodes['#agendaSearch'].value='국립현대미술관';nodes['#agendaSearch'].listeners.input();
  assert(nodes['#agendaList'].children.length>1);
  assert(nodes['#agendaList'].children.every(b=>runtimeEvents[Number(b.dataset.index)].venue.includes('국립현대미술관')));
  nodes['#agendaSearch'].value='존재하지않는행사';nodes['#agendaSearch'].listeners.input();
  assert.equal(nodes['#agendaList'].children.length,0);
  assert(nodes['#agendaCount'].textContent.includes('검색 결과가 없습니다'));
  nodes['#clearAgendaSearch'].click();assert.equal(nodes['#agendaSearch'].value,'');assert(nodes['#clearAgendaSearch'].disabled);
  assert(nodes['#agendaList'].children.length>0);
  nodes['#mobileDate'].value='1';nodes['#mobileDate'].listeners.change();
  assert(nodes['#previousDay'].disabled);nodes['#previousDay'].click();assert.equal(nodes['#mobileDate'].value,'1');
  nodes['#nextDay'].click();assert.equal(nodes['#mobileDate'].value,'2');
  nodes['#previousDay'].click();assert.equal(nodes['#mobileDate'].value,'1');
  nodes['#mobileDate'].value='31';nodes['#mobileDate'].listeners.change();
  assert(nodes['#nextDay'].disabled);nodes['#nextDay'].click();assert.equal(nodes['#mobileDate'].value,'31');
  for(const [query,count] of [['북서울미술관',4],['남서울미술관',2],['크리스마스마켓',0]]){
    nodes['#agendaSearch'].value=query;nodes['#agendaSearch'].listeners.input();
    assert.equal(nodes['#agendaList'].children.length,count,query);
  }
  nodes['#agendaSearch'].value='보신각';nodes['#agendaSearch'].listeners.input();
  assert.equal(nodes['#agendaList'].children.length,1);
  assert.equal(nodes['#agendaList'].children[0].children[1].textContent,'제야의 종 타종행사');
  nodes['#clearAgendaSearch'].click();
  nodes['#mobileDate'].value='8';nodes['#mobileDate'].listeners.change();
  nodes['#goToday'].click();
  assert.equal(nodes['#mobileDate'].value,String(today||8),now);
  const indexes=items=>items.map(item=>Number(item.dataset.index));
  for(let d=1;d<=31;d++){
    nodes['#mobileDate'].value=String(d);nodes['#mobileDate'].listeners.change();
    const option=nodes['#mobileDate'].children[d-1];
    assert.equal(option.value,String(d));
    assert.equal(option.textContent,dayLabel(d));
    assert.equal(nodes['#agendaTitle'].textContent,dayLabel(d));
    const day=days[d-1];
    assert.equal(Number(day.children[0].textContent),d);
    assert.equal(grid.children.indexOf(day)%7,weekday(dayISO(d)));
    assert.equal(has(day,'sun'),weekday(dayISO(d))===0);
    if(mobile) assert.deepEqual(queryAll('.chosen'),[day],dayISO(d));
    const expected=expectedOnDay(d);
    assert.deepEqual(indexes(day.children.slice(1)),expected,'Month '+dayISO(d));
    assert.deepEqual(indexes(nodes['#agendaList'].children),expected,'Agenda '+dayISO(d));
    for(const item of nodes['#agendaList'].children){
      const event=runtimeEvents[Number(item.dataset.index)];
      assert.equal(item.children[0].textContent,event.place||event.venue);
      assert.equal(item.children[1].textContent,event.displayName,'Shortened mobile event title');
      assert.equal(item.children[2].textContent,event.period);
      assert.equal(item.className,'feature mobile-item '+event.c);
    }
  }
  nodes['#toggleMobileView'].click();assert(nodes['.calendar'].className.includes('month-mode'));
  nodes['#toggleMobileView'].click();assert(!nodes['.calendar'].className.includes('month-mode'));
  if(mobile){
    const item=nodes['#agendaList'].children[0];item.click();
    assert(nodes['#detailDialog'].open);
    assert.equal(nodes['#feature h4'].textContent,item.children[1].textContent);
    nodes['#closeDetail'].click();assert(item.focused,'Focus returns to mobile list item');
    nodes['#mobileDate'].value='8';nodes['#mobileDate'].listeners.change();
    assert(has(days[7],'chosen'),'List date also selects month cell');
    nodes['#agendaSearch'].value='존재하지않는행사';nodes['#agendaSearch'].listeners.input();
    assert.equal(nodes['#agendaList'].children.length,0);
    nodes['#toggleMobileView'].click();
    assert(html.includes('.calendar.month-mode #agendaCount{display:none}'),'Month view hides list search count');
    queryAll('.event').at(-1).click();nodes['#closeDetail'].click();
    assert.equal(nodes['#mobileDate'].value,'31','Month selection updates list date');
    assert.equal(nodes['#agendaTitle'].textContent,dayLabel(31));
    assert(nodes['.calendar'].className.includes('month-mode'),'Month selection keeps month view');
    nodes['#toggleMobileView'].click();
    assert.equal(nodes['#mobileDate'].value,'31');
    assert.equal(nodes['#agendaSearch'].value,'존재하지않는행사','Search preserved on view switch');
    assert.equal(nodes['#agendaList'].children.length,0);
    nodes['#clearAgendaSearch'].click();
    assert(nodes['#agendaList'].children.length>0);
  }
  assert(!nodes['#filterDialog'].open,'Filters do not open automatically');
  if(mobile){
    nodes['#openFilters'].click();
    assert(nodes['#filterDialog'].open);
    assert.equal(nodes['.filters'].parentElement,nodes['#filterDialogContent']);
    nodes['#closeFilters'].click();
    assert(!nodes['#filterDialog'].open);
    assert.equal(nodes['.filters'].parentElement,nodes['#filterHome']);
    assert(nodes['#openFilters'].focused);
  }
  assert(!nodes['#detailDialog'].open,'No automatic popup on load');
  const rendered=queryAll('.event');
  assert.equal(new Set(rendered.map(b=>b.dataset.index)).size,events.length);
  for(const button of rendered) {
    const e=runtimeEvents[Number(button.dataset.index)];button.click();
    assert.equal(nodes['#officialLink'].href,e.link);
    assert.equal(nodes['#period'].textContent,e.period);
    assert.equal(nodes['#feature span'].textContent,e.period);
    if(e.note)assert.equal(nodes['#feature p'].textContent,e.note);
    assert.equal(nodes['#feature h4'].textContent,e.displayName);
    assert.equal(button.title,e.displayName);
    assert.equal(nodes['#sideDate'].textContent,e.permanent?'상시 관람 · 휴관일 제외':e.actual[0]+' 시작');
    assert.equal(button.className,'event '+e.c);
    assert.equal(button.dataset.category,e.category);
    assert(button.children[0].textContent.trim(),e.n);
    if(e.n==='서울콘 (SEOULCon)')assert(button.children[0].textContent.includes('서울콘'),e.n);
    assert(!/[《》]/.test(button.children[0].textContent));
    assert.equal(nodes['#feature'].className,'feature '+e.c);
    assert.equal(nodes['#place'].textContent,e.place||e.venue);
    assert.equal(nodes['#officialLink'].textContent,e.hasDetailLink?'공식 행사 상세 보기':'기관 공식 일정 보기');
    if(mobile){
      assert(nodes['#detailDialog'].open);
      assert.equal(nodes['.side'].parentElement,nodes['#detailDialog']);
      assert.equal(document.body.style.position,'fixed');
      nodes['#closeDetail'].click();
      assert(!nodes['#detailDialog'].open);
      assert.equal(nodes['.side'].parentElement,detailHome);
      assert.equal(document.body.style.cssText,'');
      assert.equal(window.scrollY,2400);
      assert(button.focused);
    }else assert(!nodes['#detailDialog'].open);
  }
  for(const category of boxes.map(b=>b.value)) {
    boxes.forEach(b=>b.checked=b.value===category);boxes[0].listeners.change();
    assert(nodes['#agendaList'].children.every(item=>runtimeEvents[Number(item.dataset.index)].category===category));
    for(const button of rendered) assert.equal(button.style.display,button.dataset.category===category?'flex':'none');
  }
  nodes['#resetFilters'].click();
  assert.equal(nodes['#filterStatus'].textContent,'전체 유형 표시 중');
  assert(boxes.every(b=>b.checked));assert(rendered.every(b=>b.style.display==='flex'));
  if(mobile){
    nodes['#openFilters'].click();media.matches=false;media.change();
    assert(!nodes['#filterDialog'].open);
    assert.equal(nodes['.filters'].parentElement,nodes['#filterHome']);
    media.matches=true;
    rendered.at(-1).click();media.matches=false;media.change();
    assert(!nodes['#detailDialog'].open,'Resize closes popup');
    assert.equal(nodes['.side'].parentElement,detailHome);
    assert(!nodes['.side'].scrolled,'No jump to bottom of calendar');
  }
  return rendered.length;
}
// Fixed UTC instants immediately before/after the month boundaries in Korea.
const scenarios=[
  ['2026-11-30T14:59:59Z',false,null],
  ['2026-11-30T15:00:00Z',true,1],
  ['2026-12-13T15:00:00Z',false,14],
  ['2026-12-14T03:00:00Z',true,14],
  ['2026-12-31T14:59:59Z',true,31],
  ['2026-12-31T15:00:00Z',true,null]
];
const counts=scenarios.map(args=>exercise(...args));
assert.equal(new Set(counts).size,1);
const externalURLs = new Set([...events.map(e=>e.link),...anchors.map(([,url])=>url).filter(u=>u.startsWith('https:'))]);
console.log(JSON.stringify({result:'PASS',events:events.length,venues:venues.length,eventURLs:new Set(events.map(e=>e.link)).size,anchorURLs:anchors.length,renderedButtons:counts[0],externalURLs:externalURLs.size,directLinks:events.filter(e=>e.hasDetailLink).length,datesChecked:events.filter(e=>!e.permanent).length*2,weekdayMethods:3,gridCells:35,days:31,leadingBlanks,trailingBlanks,runtimeScenarios:scenarios.length,notes:'Offline DOM harness; remote access and visual layout are separate checks.'},null,2));
