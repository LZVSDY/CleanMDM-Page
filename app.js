'use strict';
const $ = selector => document.querySelector(selector);
const each = (selector, callback) => document.querySelectorAll(selector).forEach(callback);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const menu = $('.menu');
function toggleMenu(on) {
  menu.setAttribute('aria-expanded', on);
  menu.setAttribute('aria-label', on ? 'Close menu' : 'Open menu');
}
menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.site-header')) toggleMenu(false);
});
const navLinks = [...document.querySelectorAll('#primary a')];
const sections = navLinks.map(link => $(link.hash));
function highlightSection() {
  const active = sections.findIndex(section => {
    const rect = section.getBoundingClientRect();
    return rect.top <= 120 && rect.bottom > 120;
  });
  navLinks.forEach((link, i) => {
    if (i === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll', highlightSection, {passive:true});
highlightSection();

// Contact positions in the two rows of the paper figure, in percent.
const feet = [[5.9,90.8],[17.8,89.5],[24,91.7],[32.8,91.5],[44,90.6],[56.8,90],[64.6,87],[81.6,91.4],[87.2,90.6]];
for (const layer of ['cleaned','draft']) {
  feet.forEach(([x,y],index) => {
    if (layer === 'draft' && [5,6].includes(index)) return;
    const shadow = document.createElement('i');
    shadow.style.left = x + '%';
    shadow.style.top = y + '%';
    $('.' + layer + ' .shadows').append(shadow);
  });
}
const reveal = $('#compare');
function splitAt(value) {
  reveal.value = value;
  $('.reveal').style.setProperty('--split', reveal.value + '%');
  const input = Math.round(Number(reveal.value));
  reveal.setAttribute('aria-valuetext', input + '% input, ' + (100-input) + '% CleanMDM');
}
reveal.addEventListener('input', () => splitAt(reveal.value));
$('#show-draft').addEventListener('click', () => splitAt(100));
$('#drag-hint').addEventListener('click', () => splitAt(reveal.defaultValue));
$('#show-clean').addEventListener('click', () => splitAt(0));
splitAt(reveal.value);

const demo = $('#demo');
const clip = $('#clip');
const player = $('#clips');
const frameView = $('#frames');
const playButton = $('#play-clip');
const scrub = $('#scrub');
const dialog = $('#viewer');
const speed = $('#speed');
const poster = $('#play-demo');
demo.controls = false;
const fullButton = $('#large-clip');
const tasks = {
  kick: {
    name: 'Side kick', baseline:'GenMo',
    note:'Compare the height and angle of the kick with the 2D pose in the corner.'
  },
  step: {
    name:'High step', baseline:'StableMotion',
    note:'Watch the supporting foot during the high step, then follow the raised hand.'
  },
  crawl: {
    name:'Transition to crawling', baseline:'CondMDI',
    note:'Follow the hands as they meet the ground between the standing and crawling poses.'
  }
};
let activeTask = 'kick';
let inView = false;
let wantsPlay = !reduced.matches;
let seeking = false;

function playDemo(start) {
  clip.pause();
  poster.hidden = true;
  demo.controls = true;
  if (start !== undefined) demo.currentTime = start;
  demo.play().catch(() => { demo.controls = true; });
}
poster.addEventListener('click', () => playDemo());
$('#watch-demo').addEventListener('click', () => playDemo());
each('[data-jump]', button => button.addEventListener('click', () => playDemo(Number(button.dataset.jump))));
demo.addEventListener('play', () => { poster.hidden = true; demo.controls = true; clip.pause(); });
demo.addEventListener('ended', () => { poster.hidden = false; demo.controls = false; });
demo.addEventListener('pause', syncPlayback);

function syncPlayback() {
  if (inView && wantsPlay && demo.paused && !document.hidden && !dialog.open && !seeking && !player.hidden) {
    clip.play().catch(() => updatePlayIcon());
  } else clip.pause();
}
function updatePlayIcon() {
  playButton.setAttribute('aria-label',clip.paused ? 'Play comparison' : 'Pause comparison');
  playButton.querySelector('use').setAttribute('href', clip.paused ? '#play' : '#pause');
}
function setPlaying() {
  wantsPlay = clip.paused;
  if (wantsPlay) {
    demo.pause();
    inView = true;
  }
  syncPlayback();
}
function timestamp(seconds) {
  return Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0');
}
function position() {
  const duration = Number.isFinite(clip.duration) ? clip.duration : 0;
  const current = clip.currentTime || 0;
  const fraction = duration ? current/duration : 0;
  if (!seeking) scrub.value = Math.round(fraction*1000);
  scrub.style.setProperty('--played', (Number(scrub.value)/10) + '%');
  scrub.setAttribute('aria-valuetext', current.toFixed(1) + ' of ' + duration.toFixed(1) + ' seconds');
  $('.current').textContent = timestamp(current);
  $('.duration').textContent = timestamp(Math.ceil(duration));
}
clip.controls = false;
clip.addEventListener('play', updatePlayIcon);
clip.addEventListener('pause', updatePlayIcon);
clip.addEventListener('timeupdate', position);
clip.addEventListener('loadedmetadata', () => {
  clip.playbackRate = Number(speed.value);
  position();
});
clip.addEventListener('click', setPlaying);
playButton.addEventListener('click', setPlaying);
speed.addEventListener('change', () => {clip.playbackRate = Number(speed.value);});
scrub.addEventListener('pointerdown', event => {
  scrub.setPointerCapture(event.pointerId);
  seeking = true;
  clip.pause();
});
scrub.addEventListener('input', () => {
  if (Number.isFinite(clip.duration)) clip.currentTime = Number(scrub.value)*clip.duration/1000;
  position();
});
scrub.addEventListener('lostpointercapture', () => {seeking = false; syncPlayback();});
const visibility = new IntersectionObserver(entries => {
  inView = entries[0].isIntersecting;
  syncPlayback();
}, {threshold:0.2});
visibility.observe(player);
document.addEventListener('visibilitychange', syncPlayback);
reduced.addEventListener('change', () => { wantsPlay = !reduced.matches; syncPlayback(); });
function pressed(selector, active) {
  each(selector, button => button.setAttribute('aria-pressed', button === active));
}
function chooseTask(button) {
  activeTask = button.dataset.task;
  const task = tasks[activeTask];
  pressed('.tasks button', button);
  $('#comparison').dataset.task = activeTask;
  each('tr[data-metric]', row => row.classList.toggle('current-task',row.dataset.metric === activeTask));
  $('#task-summary').textContent = task.note;
  $('#baseline').textContent = task.baseline;
  clip.setAttribute('aria-label',task.name + ' with CleanMDM on the left and ' + task.baseline + ' on the right');
  clip.poster = './assets/' + activeTask + '.jpg';
  clip.src = './assets/' + activeTask + '.mp4';
  clip.load();
  syncPlayback();
}
$('tr[data-metric="kick"]').classList.add('current-task');
each('.tasks button', button => button.addEventListener('click', () => {
  if (button.dataset.task !== activeTask) chooseTask(button);
}));
each('[data-view]', button => button.addEventListener('click', () => {
  pressed('[data-view]',button);
  player.hidden = button.dataset.view !== 'clips';
  frameView.hidden = !player.hidden;
  syncPlayback();
}));
function fullState() {
  const full = document.fullscreenElement === player || player.classList.contains('expanded');
  fullButton.setAttribute('aria-label',full ? 'Exit full screen' : 'Show comparison full screen');
  fullButton.querySelector('use').setAttribute('href',full ? '#close' : '#expand');
}
fullButton.addEventListener('click', async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else if (player.classList.contains('expanded')) player.classList.remove('expanded');
  else {
    try { await player.requestFullscreen(); }
    catch { player.classList.add('expanded'); }
  }
  fullState();
});
document.addEventListener('fullscreenchange', fullState);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    toggleMenu(false);
    player.classList.remove('expanded');
    fullState();
  }
});
const figureInfo = {
  method:['Model architecture','CleanMDM conditions, training and inference.'],
  teaser:['Guided motion cleanup','A rough draft, a sketch and poses, then the repaired motion.'],
  comparison:['Visual comparisons','Reference, input, baseline and output for the kick, high step and crawl.']
};
const figure = $('#figure-image');
const artboard = $('.artboard');
const zoom = $('#zoom-figure');
function zoomFigure(on, x=0.5, y=0.5) {
  artboard.classList.toggle('zoomed',on);
  zoom.setAttribute('aria-label',on ? 'Zoom out' : 'Zoom in');
  zoom.setAttribute('aria-pressed',on);
  artboard.scrollLeft = on ? x*figure.offsetWidth - artboard.clientWidth/2 : 0;
  artboard.scrollTop = on ? y*figure.offsetHeight - artboard.clientHeight/2 : 0;
}
each('[data-figure]', button => button.addEventListener('click', () => {
  const id = button.dataset.figure;
  $('#figure-title').textContent = figureInfo[id][0];
  figure.alt = figureInfo[id][1];
  figure.src = './assets/' + id + '.png';
  $('#original').href = figure.src;
  clip.pause();
  demo.pause();
  dialog.showModal();
  zoomFigure(false);
}));
$('#close-figure').addEventListener('click', () => dialog.close());
dialog.addEventListener('close',syncPlayback);
dialog.addEventListener('click',event => {if (event.target === dialog) dialog.close();});
zoom.addEventListener('click', () => zoomFigure(!artboard.classList.contains('zoomed')));
figure.addEventListener('click', event => {
  const rect = figure.getBoundingClientRect();
  const scale = Math.min(rect.width/figure.naturalWidth, rect.height/figure.naturalHeight);
  const x = (event.clientX - rect.left - rect.width/2)/(figure.naturalWidth*scale) + .5;
  const y = (event.clientY - rect.top - rect.height/2)/(figure.naturalHeight*scale) + .5;
  zoomFigure(!artboard.classList.contains('zoomed'),x,y);
});
let copyTimer;
$('#copy').addEventListener('click', async () => {
  const bibtex = $('#bibtex');
  let ok = false;
  try {
    await navigator.clipboard.writeText(bibtex.textContent);
    ok = true;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(bibtex);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    try { ok = document.execCommand('copy'); } catch {}
    if (ok) selection.removeAllRanges();
  }
  $('#copy span').textContent = ok ? 'Copied' : 'Select and copy';
  $('#copy use').setAttribute('href',ok ? '#tick' : '#copy-icon');
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    $('#copy span').textContent = 'Copy BibTeX';
    $('#copy use').setAttribute('href','#copy-icon');
  },2100);
});
document.documentElement.classList.add('js');
