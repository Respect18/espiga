const {chromium}=require(process.argv[2]);let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'PASA ':'FALLA',n,c?'':x)};
(async()=>{const b=await chromium.launch();for(const sch of['light','dark']){const c=await b.newContext({viewport:{width:360,height:740},timezoneId:'America/Lima',colorScheme:sch,reducedMotion:'reduce'}),p=await c.newPage();p.setDefaultTimeout(4000);const er=[];p.on('pageerror',e=>er.push(e.message));
await p.clock.install({time:new Date('2026-12-15T10:00:00-05:00')});await p.goto('http://127.0.0.1:8123/index.html');
const chk=async n=>{await p.addScriptTag({path:'node_modules/axe-core/axe.min.js'});const r=await p.evaluate(async()=>[(await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa']})).violations.map(v=>v.id+v.nodes[0].html),document.documentElement.scrollWidth-innerWidth]);ok(n+' accesible',!r[0].length,r[0].join());ok(n+' sin desborde',r[1]<=0,r[1]);await p.screenshot({path:`e-${n}-${sch}.png`})};
const T=s=>p.locator(s).innerText();
await p.fill('#from','2026-09');await p.check('#easy0');await p.click('#start .main');
ok('sencilla activa',await p.locator('.easy').count()===1&&await p.locator('nav a').count()===4&&await p.locator('[data-a=start]').count()===0);
await p.click('text=Anotar mis horas');await p.click('[aria-label="Más horas"]');await p.click('[aria-label="Más horas"]');await p.click('[aria-label="Más minutos"]');await p.click('[aria-label="Menos horas"]');await chk('anotar');
const vis=await p.locator('#entry .main').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight);ok('Guardar visible sin deslizar',vis);
await p.click('#entry .main');ok('1 h 15',(await T('.big'))==='1 h 15 min',await T('.big'));await p.clock.runFor(7000);await chk('inicio');
await p.click('nav a[href="#ajustes"]');await p.waitForSelector('#easy');await chk('datos');await p.uncheck('#easy');await p.click('nav a[href="#mes"]');await p.waitForSelector('.ring');
await p.locator('.hero').click({position:{x:180,y:330}});ok('imagen no abre nada',!await p.evaluate(()=>sheet.open));
await p.click('.item');await p.fill('#en','carta');await p.check('#ec');await p.click('#entry .main');await p.evaluate(()=>{});
await p.click('nav a[href="#ajustes"]');await p.check('#easy');await p.click('nav a[href="#mes"]');await p.click('.item');await p.click('[aria-label="Más horas"]');await p.click('#entry .main');
const e=await p.evaluate(()=>JSON.parse(localStorage['espiga.v1']).entries[0]);ok('editar conserva nota y crédito',e.n==='carta'&&e.t==='c'&&e.m===135,JSON.stringify(e));
await p.click('nav a[href="#ajustes"]');await p.uncheck('#easy');await p.click('nav a[href="#mes"]');await p.click('[data-a=start]');await p.clock.setSystemTime(new Date('2026-12-15T19:00:00-05:00'));await p.click('[data-a=stop]');ok('avisa cronómetro olvidado',/olvidaste/.test(await T('#entry')));
ok('sin errores',!er.length,er.join());await c.close()}await b.close();console.log('fallas',bad)})().catch(e=>{console.log(e);process.exit(1)})
