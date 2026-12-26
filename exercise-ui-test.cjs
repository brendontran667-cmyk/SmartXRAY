// The exercises on the page: choosing, the plan, doing them by hand, by the clock and with a camera that sees no one.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  await Promise.all([{width:1280,height:800},{width:390,height:800},{width:320,height:568},{width:750,height:340}].map(async viewport=>{
   const context=await browser.newContext({viewport}),p=await context.newPage(),errors=[]
   p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message))
   const picture=(n,full=true)=>process.env.PICTURES&&p.screenshot({path:`${process.env.PICTURES}/${n}_${viewport.width}.png`,fullPage:full})
   await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{const c=document.createElement('canvas');c.width=1280;c.height=720;const x=c.getContext('2d');setInterval(()=>{x.fillStyle='#667';x.fillRect(0,0,1280,720)},60);return c.captureStream(15)}})
   await p.goto(process.env.URL||'http://localhost:3100/')
   const wide=async n=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),n+' is wider than the screen at '+viewport.width)
   const text=s=>p.textContent(s),kept=()=>p.evaluate(()=>JSON.parse(localStorage['range-patients']||'[]'))
   const card=id=>`[data-exercise=${id}]`,add=(id,n=0)=>p.click(`${card(id)} .add button >> nth=${n}`),shown=()=>p.locator('#exercise .grid .card').count()
   await p.click('[data-mode=clinic]');await p.click('[data-part=exercise]')
   // Finding
   assert.equal(await shown(),50);await wide('Library')
   await p.fill('#exercise input[type=search]','con lac');assert(await p.isVisible(card('con-lac')));assert(await shown()<5)
   await p.fill('#exercise input[type=search]','zzzz');assert.equal(await shown(),0);await p.fill('#exercise input[type=search]','')
   await p.click('text="Camera đếm được"');assert.equal(await shown(),11);await p.click('text="Camera đếm được"')
   await p.click('#exercise .chips button >> text="Gối"');assert.equal(await shown(),7);await p.click('#exercise .chips button >> text="Gối"')
   // Both sides, and out again
   await add('con-lac',1);await add('duoi-goi-ngoi',0);await add('duoi-goi-ngoi',1);await add('xoay-co');await add('ngoi-dung');await add('ngoi-dung')
   assert.match(await text('.basket'),/3 bài trong đơn nháp/)
   await p.click(card('duoi-goi-ngoi')+' .open');await wide('Detail')
   assert(await p.locator('#exercise .text a').first().getAttribute('href'));await p.click('#exercise .bar button')
   // What was chosen before the patient was entered goes to the patient.
   await p.click('.basket button');await wide('Plan');assert.equal(await p.locator('.item').count(),3);assert.match(await text('.item >> nth=1'),/hai bên/)
   await p.click('.notice >> text="Thêm bệnh nhân"');await p.click('#exercise form .main');assert.match(await text('#exercise form .bad'),/mã bệnh nhân/)
   await p.fill('#exercise form input','BN <b>7</b>');await wide('Form');await p.click('#exercise form .main')
   assert.match(await text('#exercise .bar h2'),/BN <b>7<\/b>/,'Text of a patient is never read as code')
   assert.deepEqual((await kept())[0].plan.map(o=>[o.id,o.side]),[['con-lac','r'],['duoi-goi-ngoi','both'],['xoay-co','']])
   // Dose, words, order
   await p.click('.item summary >> nth=0');await p.click('[aria-label="Số lần bớt"] >> nth=0');await p.click('[aria-label="Số hiệp bớt"] >> nth=0');for(let i=0;i<9;i++)await p.click('[aria-label="Số hiệp bớt"] >> nth=0')
   let first=(await kept())[0].plan[0];assert.equal(first.reps,9);assert.equal(first.sets,1)
   await p.fill('.item input >> nth=0','Tập <i>chậm</i>');await p.press('.item input >> nth=0','Enter');await p.waitForFunction(()=>JSON.parse(localStorage['range-patients'])[0].plan[0].note)
   await p.click('[aria-label="Đưa lên: Xoay cổ"]');assert.equal((await kept())[0].plan[1].id,'xoay-co');await p.click('[aria-label="Đưa xuống: Xoay cổ"]')
   await picture('exercise-plan')
   if(process.env.PICTURES&&viewport.width===1280)await p.pdf({path:process.env.PICTURES+'/exercise.pdf',format:'A4'})
   // By hand
   await p.click('text="Bắt đầu tập"');assert.match(await text('.doing strong'),/0\/9/);await p.click('text="Xong 1 lần"');assert.match(await text('.doing strong'),/1\/9/);await wide('Doing');await picture('exercise-doing')
   await p.click('text="Xong hiệp này"')
   // The next one opens the camera. It sees no one, says so and counts nothing.
   await p.waitForSelector('#exerciseBar');await p.waitForFunction(()=>/Chưa thấy/.test(document.querySelector('#exerciseBar').textContent),null,{timeout:90000})
   assert.match(await text('#exerciseBar strong'),/0\/10/);assert(!await p.isVisible('#dock'))
   const out=await p.evaluate(()=>[...document.querySelectorAll('#exerciseBar button')].filter(b=>{const r=b.getBoundingClientRect();return r.right>innerWidth+1||r.left<0||r.bottom>innerHeight+1||r.top<0}).map(b=>b.textContent));assert.deepEqual(out,[],'Outside the screen at '+viewport.width)
   await picture('exercise-camera',false)
   await p.click('#exerciseBar >> text="Tính 1 lần"');await p.click('#home');assert.match(await text('#exercise'),/đang tạm dừng.*đã làm 1\/10/i)
   assert(!await p.evaluate(()=>document.body.classList.contains('training')))
   await p.click('text="Tập tiếp với camera"');await p.waitForSelector('#exerciseBar');assert.match(await text('#exerciseBar strong'),/1\/10/)
   await p.click('#exerciseBar >> text="Không dùng camera"');assert(await p.isVisible('.doing'))
   // The clock
   await p.click('text="Bắt đầu giữ"');await p.waitForFunction(()=>/Giữ: \d/.test(document.querySelector('.state').textContent));await p.click('text="Tạm dừng"')
   await p.click('text="Dừng buổi tập"');await p.click('.pain button >> nth=3');await wide('Finish');await p.click('text="Lưu buổi tập"')
   const done=(await kept())[0].sessions;assert.equal(done.length,1);assert.equal(done[0].pain,3);assert.equal(done[0].done[0].reps,9)
   assert.match(await text('.past'),/3\/10/);await wide('History')
   // Kept, also after the part for the range of motion has written the same patient
   await p.reload();if(!await p.isVisible('[data-part=range]'))await p.click('[data-mode=clinic]');await p.click('[data-part=range]');await p.click('#range .person');assert.equal(await p.inputValue('#range form input >> nth=0'),'BN <b>7</b>','Without joints the form opens, to choose them')
   await p.click('[data-part=exercise]');await p.selectOption('#exercise .for select',{index:1});assert.match(await text('.basket'),/3 bài/)
   await p.click('.basket button');await p.click('.past button');await p.click('.past button');assert.equal((await kept())[0].sessions.length,0);assert.equal((await kept())[0].plan.length,3)
   assert.deepEqual(errors,[]);await context.close();console.log(viewport.width,'ok')
  }))
  console.log('OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
