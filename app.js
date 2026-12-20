'use strict';
const bank = window.QUESTION_BANK || [];
const titles = [
  'Nhập môn và sự ra đời của Đảng', 'Đấu tranh giành chính quyền (1930–1945)', 'Xây dựng chính quyền và kháng chiến chống Pháp',
  'Cách mạng hai miền (1954–1975)', 'Cả nước quá độ sau năm 1975', 'Đổi mới và phát triển'
];
const el = id => document.getElementById(id);
const add = (parent, tag, value, cls) => {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (cls) node.className = cls;
  parent.append(node);
  return node;
};
const key = 'lsd-on-thi-v1';
const shuffleKey = 'lsd-on-thi-shuffle-v1';
const seedKey = 'lsd-on-thi-shuffle-seed-v1';
const shuffleControl = el('shuffle-answers');
let shuffleEnabled = false;
let shuffleSeed = Math.floor(Math.random() * 0x100000000) >>> 0;
try {
  shuffleEnabled = localStorage.getItem(shuffleKey) === '1';
  const kept = localStorage.getItem(seedKey);
  if (/^\d{1,10}$/.test(kept || '') && Number(kept) <= 0xffffffff) shuffleSeed = Number(kept);
  else localStorage.setItem(seedKey, String(shuffleSeed));
} catch {}
shuffleControl.checked = shuffleEnabled;
function orderSensitive(text) {
  const t = String(text || '').normalize('NFC');
  const relative = /(?:cả(?:\s+(?:hai|ba|bốn))?|tất cả|hai|ba|bốn|các|mọi|không có)\s+(?:(?:các|những|hai|ba|bốn)\s+)*(?:(?:phương án|đáp án|lựa chọn|ý|câu|mục)\s+)?(?:(?:nêu|ở|phía)\s+)*(?:trên|dưới)(?![\p{L}])/iu;
  const positional = /(?:đáp án|phương án|lựa chọn|ý|mục)\s+(?:(?:đứng|xếp)\s+)?(?:đầu(?:\s+tiên)?|cuối(?:\s+cùng)?|thứ\s+(?:nhất|hai|ba|tư|\d+))(?=$|[^\p{L}])/iu;
  const letterRef = /(?:đáp án|phương án|lựa chọn|ý|mục)\s*[:(]?\s*[A-D](?=$|[^\p{L}\p{N}])|(?:^|[^\p{L}\p{N}])[A-D]\s*(?:[.,/+&–-]|và|hoặc|lẫn|đến)\s*[A-D](?=$|[^\p{L}\p{N}])|(?:^|[^\p{L}\p{N}])[A-D]\s*[.)](?:\s|$)/iu;
  return relative.test(t) || positional.test(t) || letterRef.test(t);
}
function optionOrder(q, size) {
  const order = Array.from({length:size}, (_,i)=>i);
  if (!shuffleEnabled || q.type === 'tf' || q.type === 'review' || size < 2 ||
      [q.stem,q.context,...(q.rows || []),...(q.options || [])].some(orderSensitive)) return order;
  // Stable Fisher–Yates permutation of canonical indices for this device and question.
  // This is a UI randomizer, not a security primitive.
  let state = (2166136261 ^ shuffleSeed) >>> 0;
  for (const ch of String(q.id)) state = Math.imul(state ^ ch.codePointAt(0), 16777619) >>> 0;
  for (let i = order.length - 1; i > 0; i--) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    const j = Math.floor(state / 0x100000000 * (i + 1));
    [order[i],order[j]] = [order[j],order[i]];
  }
  return order;
}
let saved = {};
try { const p = JSON.parse(localStorage.getItem(key) || '{}'); if (p && typeof p === 'object') saved = p; } catch {}
const store = () => { try { localStorage.setItem(key, JSON.stringify(saved)); } catch {} };
const part = n => bank.filter(q => q.lesson === n);
const answer = q => saved[q.id];
const graded = q => q.type !== 'review';
const same = (a, b) => Array.isArray(a) && a.length === b.length && a.every((x,i) => x === b[i]);
const label = q => 'Câu ' + q.number + (q.variant ? ' (' + q.variant + ')' : '');
const lessonStats = n => {
  const qs = part(n), valid = qs.filter(graded), done = valid.filter(q => Array.isArray(answer(q)));
  return [done.length,done.filter(q => same(answer(q),q.correct)).length,valid.length];
};
const typeLabel = {single:'Chọn một đáp án',multiple:'Chọn nhiều đáp án',tf:'Đúng / Sai',fill:'Điền vào chỗ trống',match:'Ghép cặp',review:'Tự đối chiếu'};
let current = 0, position = 0, wrong = false, queue = [];
function library() {
  el('library').hidden = false;
  el('practice').hidden = true;
  el('lessons').replaceChildren();
  el('totals').textContent = bank.length + ' câu · ' + titles.length + ' bài';
  titles.forEach((t, i) => {
    const n = i + 1, [done,good,total] = lessonStats(n);
    const button = add(el('lessons'),'button',undefined,'tile');
    add(button,'span','BÀI ' + n,'eyebrow'); add(button,'strong',t);
    add(button,'small',part(n).length + ' câu · ' + (done ? 'Đã làm ' + done + '/' + total + ' · Đúng ' + good : 'Chưa bắt đầu'));
    button.addEventListener('click', () => start(n));
  });
}
function start(n) {
  current = n; wrong = false; queue = part(n);
  position = queue.findIndex(q => graded(q) && !answer(q));
  if (position < 0) position = 0;
  el('library').hidden = true; el('practice').hidden = false;
  el('lesson-number').textContent = 'BÀI ' + n;
  el('lesson-heading').textContent = titles[n-1];
  render();
  el('lesson-heading').focus();
}
function move(i) {
  if (i < 0 || i >= queue.length) return;
  position = i; render();
  el('question-title')?.focus();
}
const dragDrafts = new Map();
const groupedMatches = new Set(['3-36','3-38','4-39']);
function renderDragMatch(form, q, solved, savedAnswer) {
  const grouped = groupedMatches.has(q.id);
  const given = solved ? savedAnswer : dragDrafts.get(q.id);
  const counts = {chips: grouped ? q.rows.length : q.options.length, slots: grouped ? q.options.length : q.rows.length};
  let assignments = Array.from({length:q.rows.length}, (_,i)=>Number.isInteger(given?.[i]) ? given[i] : -1);
  let selected = -1, dragging = -1;
  const prompt=add(form,'p',grouped
    ? 'Kéo các thẻ vào đúng cột. Bạn cũng có thể bấm một thẻ rồi bấm tên cột.'
    : 'Kéo các thẻ vào từng ô tương ứng. Bạn cũng có thể bấm một thẻ rồi bấm tên ô.','hint');
  prompt.id='drag-instructions';
  const layout=add(form,'div',undefined,'drag-match'+(grouped?' drag-groups':''));
  const bankArea=add(layout,'div',undefined,'drag-bank');
  const bankHeader=add(bankArea,'div',undefined,'drag-bank-header');
  add(bankHeader,'strong','Khay đáp án');
  const returnButton=add(bankHeader,'button','Trả thẻ về khay','drag-return ghost');
  returnButton.type='button';
  returnButton.hidden=solved;
  const bank=add(bankArea,'div',undefined,'drag-bank-list');
  const targets=add(layout,'div',undefined,'drag-targets');
  const grids=[];
  for (let slot=0;slot<counts.slots;slot++) {
    const zone=add(targets,'div',undefined,'drag-zone');
    const label=grouped ? q.options[slot] : q.rows[slot];
    const title=add(zone,solved?'strong':'button',label,'drag-target');
    if(!solved){
      title.type='button';
      title.dataset.target=slot;
      title.setAttribute('aria-describedby','drag-instructions');
      zone.dataset.zone=slot;
    }
    grids.push(add(zone,'div',undefined,'drag-zone-list'));
  }
  const status=add(form,'p',undefined,'drag-status');
  status.setAttribute('role','status');
  status.setAttribute('aria-live','polite');
  const names=grouped?q.rows:q.options;
  const chipOrder=optionOrder(grouped ? {...q,id:q.id+'-group-chips',options:q.rows} : q, counts.chips);
  function labelOf(zone) {return zone<0?'khay đáp án':grouped?q.options[zone]:q.rows[zone];}
  function displayChip(parent,index,zone) {
    const chip=add(parent,solved?'span':'button',names[index],'drag-chip');
    chip.dataset.chip=index;
    if (solved){
      if(zone>=0)chip.classList.add((grouped?q.correct[index]===zone:q.correct[zone]===index)?'drag-good':'drag-bad');
      return;
    }
    chip.type='button';
    chip.draggable=true;
    chip.setAttribute('aria-pressed',String(selected===index));
  }
  function redraw(focus=-1) {
    const bankOnly=chipOrder.filter(i=>grouped?assignments[i]<0:!assignments.includes(i));
    bank.replaceChildren();
    bankOnly.forEach(i=>displayChip(bank,i,-1));
    if (!bankOnly.length) add(bank,'small','Không còn thẻ trong khay.','drag-empty');
    for(let slot=0;slot<grids.length;slot++){
      const group=grids[slot];
      group.replaceChildren();
      const list=grouped ? chipOrder.filter(i=>assignments[i]===slot) : assignments[slot]<0 ? [] : [assignments[slot]];
      if(!list.length)add(group,'small',solved?'Chưa ghép thẻ':'Thả thẻ hoặc chọn ô này','drag-empty');
      list.forEach(i=>displayChip(group,i,slot));
    }
    returnButton.disabled=selected<0 || (grouped?assignments[selected]<0:!assignments.includes(selected));
    if(focus>=0)layout.querySelector('[data-chip="'+focus+'"]')?.focus();
  }
  function place(chip,zone) {
    if(solved || !Number.isInteger(chip) || chip<0 || chip>=counts.chips || zone < -1 || zone>=counts.slots)return;
    if(grouped) assignments[chip]=zone;
    else {
      const previous=assignments.indexOf(chip);
      if(previous>=0) assignments[previous]=-1;
      if(zone>=0) assignments[zone]=chip;
    }
    dragDrafts.set(q.id,assignments.slice());
    selected=-1;
    redraw(chip);
    status.textContent='Đã chuyển thẻ đến '+labelOf(zone)+'.';
  }
  if(!solved){
    layout.addEventListener('click',event=>{
      const chip=event.target.closest('button[data-chip]');
      const target=event.target.closest('button[data-target]');
      if(chip){
        const n=Number(chip.dataset.chip);
        selected=selected===n?-1:n;
        redraw(n);
        status.textContent=selected<0?'Đã bỏ chọn thẻ.':'Đã chọn thẻ. Bấm tên '+(grouped?'cột':'ô')+' để đặt.';
      }else if(target){
        if(selected<0){status.textContent='Hãy chọn một thẻ trước rồi bấm mục cần ghép.';return;}
        place(selected,Number(target.dataset.target));
      }else if(event.target.closest('.drag-return') && selected>=0) place(selected,-1);
    });
    layout.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&selected>=0){const restore=selected;selected=-1;redraw(restore);status.textContent='Đã bỏ chọn thẻ.';}
    });
    layout.addEventListener('dragstart',event=>{
      const chip=event.target.closest('button[data-chip]');
      if(!chip || !event.dataTransfer)return;
      dragging=Number(chip.dataset.chip);
      event.dataTransfer.effectAllowed='move';
      event.dataTransfer.setData('text/plain',chip.textContent);
    });
    function destination(node){return node.closest('.drag-zone, .drag-bank');}
    function clearDrag(){layout.querySelectorAll('.drop-active').forEach(x=>x.classList.remove('drop-active'));}
    layout.addEventListener('dragover',event=>{
      const target=destination(event.target);
      if(dragging<0 || !target)return;
      event.preventDefault();
      event.dataTransfer.dropEffect='move';
      clearDrag();
      target.classList.add('drop-active');
    });
    layout.addEventListener('dragleave',event=>{
      const target=destination(event.target);
      if(target && !target.contains(event.relatedTarget))target.classList.remove('drop-active');
    });
    layout.addEventListener('drop',event=>{
      const target=destination(event.target);
      if(dragging<0 || !target)return;
      event.preventDefault();
      const chip=dragging; dragging=-1; clearDrag();
      place(chip,target.classList.contains('drag-bank')?-1:Number(target.dataset.zone));
    });
    layout.addEventListener('dragend',()=>{dragging=-1;clearDrag();});
  }
  redraw();
  return ()=>assignments.slice();
}

function render(focus = false, draft = []) {
  const qs = part(current), q = queue[position], [done,good,total] = lessonStats(current);
  const wrongCount = qs.filter(x => graded(x) && answer(x) && !same(answer(x),x.correct)).length;
  el('mistakes').textContent = wrong ? 'Tất cả câu' : 'Ôn câu sai (' + wrongCount + ')';
  el('mistakes').setAttribute('aria-pressed',String(wrong));
  el('mistakes').disabled = !wrong && !wrongCount;
  el('stats').textContent = 'Đã làm ' + done + '/' + total + ' câu tính điểm · ' + good + ' đúng' + (done === total ? ' · Đã hoàn thành bài' : '');
  el('progress').max = total || 1; el('progress').value = done;
  el('prev').disabled = position < 1; el('next').disabled = position >= queue.length - 1;
  el('jump').replaceChildren(...queue.map((x,i) => new Option(label(x),i,i===position,i===position)));
  const root=el('card'); root.replaceChildren();
  if (!q) { add(root,'p','Không còn câu sai trong lượt này.'); return; }
  add(root,'p',label(q)+' · '+typeLabel[q.type]+' · '+(position+1)+'/'+queue.length,'eyebrow');
  const head=add(root,'h2',q.stem);head.id='question-title';head.tabIndex=-1;
  if (q.context) add(root,'p',q.context,'context');
  if (q.type==='review') {
    add(root,'p',q.note,'hint');
    const d=add(root,'details'); add(d,'summary','Xem các cụm từ trong tài liệu');
    const list=add(d,'ul');q.sourceChoices.forEach(s=>add(list,'li',s));
    return;
  }
  const currentAnswer=answer(q), solved=Array.isArray(currentAnswer), form=add(root,'form');
  const checks=q.type==='single'||q.type==='multiple';
  const options=q.type==='tf'?['Đúng','Sai']:q.options;
  const order=optionOrder(q, options.length);
  let values=[];
  let readDrag;
  if(q.type==='match') {
    readDrag=renderDragMatch(form,q,solved,currentAnswer);
  } else if (checks) {
    add(form,'p',q.type==='multiple' ? 'Chọn '+q.correct.length+' phương án rồi kiểm tra.' : 'Chọn một phương án rồi kiểm tra.','hint');
    order.forEach((i, viewIndex)=>{
      const op=options[i];
      const picked=(solved ? currentAnswer : draft).includes(i);
      const l=add(form,'label',undefined,'option'+(solved?(q.correct.includes(i)?' good':picked?' bad':''):''));
      const input=add(l,'input');input.type=q.type==='single'?'radio':'checkbox';input.name='answer';input.value=i;input.checked=picked;input.disabled=solved;
      add(l,'span',String.fromCharCode(65+viewIndex)+'. '+op);values.push(input);
    });
  } else {
    const rows=q.type==='fill'?q.correct.map((_,i)=>'Chỗ trống ['+(i+1)+']'):q.rows;
    rows.forEach((row,i)=>{
      const l=add(form,'label',undefined,'pick');add(l,'span',row);
      const select=add(l,'select');select.required=true;select.disabled=solved;
      select.add(new Option('Chọn đáp án…',''));
      order.forEach(k=>select.add(new Option(options[k],k)));
      const picked=(solved ? currentAnswer : draft)[i];
      if(Number.isInteger(picked) && picked>=0)select.value=picked;
      values.push(select);
    });
  }
  if(!solved) {
    const btn=add(form,'button','Kiểm tra','submit');btn.type='submit';
    const error=add(form,'p','','hint');error.setAttribute('role','alert');
    form.addEventListener('submit', e=>{
      e.preventDefault();
      const chosen=readDrag?readDrag():checks?values.filter(x=>x.checked).map(x=>+x.value).sort((a,b)=>a-b):values.map(x=>x.value===''?-1:+x.value);
      if(chosen.length!==q.correct.length || chosen.includes(-1)) {error.textContent=checks?'Hãy chọn đúng số phương án yêu cầu trước khi kiểm tra.':'Hãy trả lời đầy đủ trước khi kiểm tra.';return;}
      saved[q.id]=chosen;dragDrafts.delete(q.id);store();render(true);
    });
  } else {
    const good= same(currentAnswer,q.correct);
    const fb=add(root,'div',undefined,'feedback'+(!good?' incorrect':''));fb.tabIndex=-1;fb.setAttribute('role','status');
    add(fb,'strong',good?'Chính xác.':'Chưa chính xác.');
    const correctInView=checks ? order.filter(i=>q.correct.includes(i)) : q.correct;
    const correct=correctInView.map((x,i)=>{
      if(checks)return String.fromCharCode(65+order.indexOf(x))+'. '+options[x];
      if(q.type==='fill')return '['+(i+1)+'] '+options[x];
      return (i+1)+'. '+q.rows[i]+' → '+options[x];
    });
    add(fb,'p','Đáp án theo tài liệu:');
    const ul=add(fb,'ul');correct.forEach(x=>add(ul,'li',x));
    const retry=add(root,'button','Thử lại câu này','ghost');retry.type='button';
    retry.addEventListener('click',()=>{delete saved[q.id];dragDrafts.delete(q.id);store();render();el('question-title')?.focus();});
    if(focus)fb.focus();
  }
}
shuffleControl.addEventListener('change',()=>{
  shuffleEnabled = shuffleControl.checked;
  try { localStorage.setItem(shuffleKey, shuffleEnabled ? '1' : '0'); } catch {}
  if (!el('practice').hidden) {
    const form=el('card').querySelector('form');
    const choices=form ? Array.from(form.querySelectorAll('input[name="answer"]:checked')) : [];
    const fields=form ? Array.from(form.querySelectorAll('select')) : [];
    const draft=fields.length ? fields.map(x=>x.value==='' ? -1 : +x.value) : choices.map(x=>+x.value);
    render(false,draft);
  }
});
el('home').addEventListener('click',library);
el('back').addEventListener('click',()=>{library();el('lessons').querySelector('button:nth-child('+current+')')?.focus();});
el('prev').addEventListener('click',()=>move(position-1));
el('next').addEventListener('click',()=>move(position+1));
el('jump').addEventListener('change',e=>move(+e.target.value));
el('mistakes').addEventListener('click',()=>{
  wrong=!wrong;queue=part(current).filter(q=>!wrong||(graded(q)&&answer(q)&&!same(answer(q),q.correct)));
  position=0;render();
});
el('reset').addEventListener('click',()=>{
  if(!window.confirm('Xóa tiến độ của Bài '+current+' trên trình duyệt này?'))return;
  for(const q of part(current)){delete saved[q.id];dragDrafts.delete(q.id);}
  store();start(current);
});
library();
