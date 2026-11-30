const slip = document.querySelector('.review-slip');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let reviewMotion;
function fillReview(target, slide) {
  const { review, reviewSource, author, date } = slide.dataset;
  if (!review) return;
  target.setAttribute('aria-label', 'Отзыв с Авито');
  target.querySelector('.review-origin').textContent = reviewSource;
  target.querySelector('p').textContent = '«' + review + '»';
  target.querySelector('cite').textContent = [author, date].filter(Boolean).join(', ');
}
function showReview(slide) {
  reviewMotion?.cancel();
  slip.hidden = !slide.dataset.review;
  if (slip.hidden) return;
  fillReview(slip, slide);
  if (!motionPreference.matches) reviewMotion = slip.animate([{opacity:.82},{opacity:1}],{duration:170,easing:'ease-out'});
}
function wireCarousel(region, onChange) {
  const track = region.querySelector('.track');
  const slides = Array.from(track.children);
  const status = region.querySelector('output');
  const reduced = motionPreference;
  const frame = track.parentElement;
  let destination = null;
  let shown = -1;
  let resetDestination;
  let flight = null;
  let queuedSteps = [];
  const releaseDestination = () => { destination = null; clearTimeout(resetDestination); };
  function current() {
    return Math.max(0, Math.min(slides.length-1, Math.round(track.scrollLeft / track.clientWidth)));
  }
  function present(i) {
    if (i === shown) return;
    slides.forEach((slide, n) => { slide.inert = n !== i; });
    status.value = (i+1) + ' из ' + slides.length;
    if (onChange) onChange(slides[i]);
    shown = i;
  }
  function sync() {
    if (!flight) present(current());
  }
  function setSlide(i) {
    present(i);
    track.scrollTo({left:i * track.clientWidth, behavior:'instant'});
  }
  function endWrap(advanceQueue = false) {
    if (!flight) return;
    const { layer, timer, to, animations } = flight;
    flight = null;
    clearTimeout(timer);
    animations.forEach(anim => anim.cancel());
    setSlide(to);
    layer.remove();
    frame.classList.remove('is-wrapping');
    releaseDestination();
    if (advanceQueue && queuedSteps.length) {
      const steps = queuedSteps;
      queuedSteps = [];
      steps.forEach(step);
    } else queuedSteps = [];
  }
  function animateWrap(to, dir) {
    const from = current();
    if (from === to || reduced.matches || !frame.animate) {
      setSlide(to);
      releaseDestination();
      return;
    }
    const layer = document.createElement('div');
    layer.className = 'carousel-flight';
    layer.setAttribute('aria-hidden', 'true');
    layer.inert = true;
    const copies = [from, to].map(i => {
      const copy = slides[i].cloneNode(true);
      copy.removeAttribute('id');
      copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
      layer.append(copy);
      return copy;
    });
    frame.append(layer);
    frame.classList.add('is-wrapping');
    const options = { duration:340, easing:'cubic-bezier(.26,.74,.31,1)', fill:'both' };
    const animations = [
      copies[0].animate([{transform:'translateX(0)'},{transform:'translateX('+(-dir*100)+'%)'}], options),
      copies[1].animate([{transform:'translateX('+(dir*100)+'%)'},{transform:'translateX(0)'}], options)
    ];
    const timer = setTimeout(() => setSlide(to), 130);
    flight = {layer, timer, to, animations};
    animations[1].onfinish = () => endWrap(true);
  }
  function step(dir) {
    if (flight) { queuedSteps.push(dir); return; }
    const raw = (destination ?? current()) + dir;
    const wrap = raw < 0 || raw >= slides.length;
    destination = (raw + slides.length) % slides.length;
    if (wrap) { animateWrap(destination, dir); return; }
    if (reduced.matches) { setSlide(destination); releaseDestination(); return; }
    track.scrollTo({left:destination * track.clientWidth, behavior:'smooth'});
    clearTimeout(resetDestination);
    resetDestination = setTimeout(releaseDestination, 550);
  }
  region.querySelectorAll('.controls button').forEach((button,i) => { button.onclick = () => step(i===0?-1:1); });
  track.addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    step(e.key==='ArrowLeft'?-1:1);
  });
  track.addEventListener('scrollend', () => {
    if (!flight && destination !== null && current() === destination) releaseDestination();
  });
  for (const event of ['pointerdown','wheel']) track.addEventListener(event, () => {
    endWrap();
    releaseDestination();
  }, {passive:true});
  track.addEventListener('scroll',sync);
  reduced.addEventListener?.('change', () => { if (reduced.matches) endWrap(); });
  if ('ResizeObserver' in window) {
    const resize = new ResizeObserver(sync);
    slides.forEach(slide=>resize.observe(slide));
  } else window.addEventListener('resize',sync);
  sync();
  return {track, jump(i) { endWrap(); releaseDestination(); setSlide(i); }};
}
// Size the review slot to the largest real quote at each viewport width, not the active quote.
const menuRegion = document.querySelector('.menu-carousel');
const reviewSlot = slip.parentElement;
const reviewReserve = document.createDocumentFragment();
menuRegion.querySelectorAll('.track figure[data-review]').forEach(slide => {
  const reserve = slip.cloneNode(true);
  reserve.classList.add('review-measure');
  reserve.setAttribute('aria-hidden','true');
  reserve.inert = true;
  reserve.hidden = false;
  fillReview(reserve, slide);
  reviewReserve.append(reserve);
});
reviewSlot.append(reviewReserve);
const menuCarousel = wireCarousel(menuRegion, showReview);
const {track} = menuCarousel;
wireCarousel(document.querySelector('.cook-carousel'));
function openLinkedPhoto() {
  const slide=document.getElementById(location.hash.slice(1));
  if (slide?.parentElement!==track) return;
  menuCarousel.jump(Array.from(track.children).indexOf(slide));
  document.getElementById('menu').scrollIntoView({behavior:'instant'});
}
window.addEventListener('load',openLinkedPhoto);
window.addEventListener('hashchange',openLinkedPhoto);
track.addEventListener('click', event => {
  const choice = event.target.closest('[data-dish]');
  if (!choice) return;
  choice.closest('figure').querySelectorAll('[data-dish]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.dish === choice.dataset.dish));
  });
});
const contactChoice = document.querySelector('#contact-choice');
let contactTrigger;
contactChoice.addEventListener('close', () => contactTrigger?.focus({preventScroll:true}));
document.querySelectorAll('[data-contact]').forEach(button => {
  button.addEventListener('click', () => {
    if (contactChoice.open) return;
    contactTrigger = button;
    contactChoice.showModal();
  });
});

/* Leave touch, wheel and keyboard scrolling in the browser's hands. */
const prices = document.querySelector('#prices');
const priceScene = prices.closest('.price-scene');
const priceLeaf = priceScene.querySelector('.price-leaf');
const notebook = priceScene.closest('main');
const priceRail = prices.querySelector('.price-rail');
const priceList = prices.querySelector('.price-list');
const cooksTitle = document.querySelector('#cooks-title');
// Three binding repeats: the holes align before and after the fixed spread.
const priceDistance = 107 * 3;
let priceTravel = 0;
let priceFrame = 0;
let showAllPrices = false;
function paintPrices() {
  priceFrame = 0;
  if (!priceScene.hasAttribute('data-pin')) return;
  const progress = Math.max(0, Math.min(1, -priceScene.getBoundingClientRect().top / priceDistance));
  priceRail.style.setProperty('--price-x', (-priceTravel * progress) + 'px');
}
function queuePricePaint() {
  if (!priceFrame && priceScene.hasAttribute('data-pin')) priceFrame = requestAnimationFrame(paintPrices);
}
function sizePrices() {
  const eligible = !motionPreference.matches && !showAllPrices &&
    CSS.supports('overflow: clip') && CSS.supports('position: sticky') && innerWidth >= 320;
  if (!eligible) {
    priceScene.removeAttribute('data-pin');
    priceList.hidden = true;
    return;
  }

  priceScene.style.setProperty('--price-distance', priceDistance + 'px');
  priceScene.setAttribute('data-pin', '');
  priceList.hidden = false;
  if (priceLeaf.offsetHeight < innerHeight ||
      cooksTitle.getBoundingClientRect().bottom - prices.getBoundingClientRect().top + 6 > innerHeight) {
    priceScene.removeAttribute('data-pin');
    priceList.hidden = true;
    return;
  }
  priceScene.style.setProperty('--leaf-phase', (notebook.getBoundingClientRect().top - priceScene.getBoundingClientRect().top) + 'px');
  priceScene.style.setProperty('--notebook-height', notebook.offsetHeight + 'px');
  priceTravel = priceRail.children[1].offsetLeft - priceRail.children[0].offsetLeft;
  paintPrices();
}
priceList.addEventListener('click', () => {
  showAllPrices = true;
  priceScene.removeAttribute('data-pin');
  prices.querySelector('h2').setAttribute('tabindex', '-1');
  prices.querySelector('h2').focus({preventScroll:true});
  priceList.hidden = true;
  prices.scrollIntoView({behavior:'instant'});
});
window.addEventListener('scroll', queuePricePaint, {passive:true});
window.addEventListener('resize', sizePrices, {passive:true});
window.addEventListener('pageshow', sizePrices);
window.addEventListener('load', sizePrices);
if ('ResizeObserver' in window) {
  const notebookLayout = new ResizeObserver(sizePrices);
  notebookLayout.observe(notebook); // menu photos and folding notes can move the paper origin
}
motionPreference.addEventListener?.('change', sizePrices);
document.fonts?.ready.then(sizePrices);
sizePrices();

/* Native details remain usable without JS; animate only their content height. */
const foldGroups = new Map();
const foldAnimations = new Map();
function isOpening(fold) {
  return foldAnimations.get(fold)?.open ?? fold.open;
}
function settleFold(fold, open) {
  const previous = foldAnimations.get(fold);
  foldAnimations.delete(fold);
  previous?.anim.cancel();
  fold.open = open;
  fold.classList.remove('is-closing');
  fold.querySelector('.fold-panel').classList.remove('is-folding');
}
function moveFold(fold, open, panel) {
  if (motionPreference.matches) { settleFold(fold, open); return; }
  const start = fold.open ? panel.getBoundingClientRect().height : 0;
  foldAnimations.get(fold)?.anim.cancel();
  if (open) fold.open = true;
  const end = open ? panel.getBoundingClientRect().height : 0;
  if (Math.abs(end - start) < .5) { settleFold(fold, open); return; }

  fold.classList.toggle('is-closing', !open);
  panel.classList.add('is-folding');
  const anim = panel.animate([{height:start+'px'},{height:end+'px'}], {
    duration:open ? 250 : 210,
    easing:'cubic-bezier(.24,.7,.3,1)',
    fill:'both'
  });
  foldAnimations.set(fold, {anim,open});
  anim.onfinish = () => {
    if (foldAnimations.get(fold)?.anim === anim) settleFold(fold, open);
  };
}
document.querySelectorAll('details[name]:is(.choice,.step-note)').forEach(fold => {
  const panel = fold.querySelector('.fold-panel');
  if (!panel?.animate) return;
  const name = fold.getAttribute('name');
  if (!foldGroups.has(name)) foldGroups.set(name, []);
  const group = foldGroups.get(name);
  group.push(fold);
  // In an animated switch let the old card close over the same frames as the new one opens.
  fold.removeAttribute('name');
  fold.querySelector('summary').addEventListener('click', event => {
    if (event.defaultPrevented || event.target.closest('a,button')) return;
    event.preventDefault();
    const open = !isOpening(fold);
    if (open) group.filter(other => other !== fold && isOpening(other))
      .forEach(other => moveFold(other, false, other.querySelector('.fold-panel')));
    moveFold(fold, open, panel);
  });
});
motionPreference.addEventListener?.('change', () => {
  if (motionPreference.matches) [...foldAnimations].forEach(([fold,state]) => settleFold(fold,state.open));
});

/* Native fragments don't include the sticky spread's extra scroll distance. */
function openLinkedCooks() {
  if (!['#chefs','#cooks'].includes(location.hash) || !priceScene.hasAttribute('data-pin')) return;
  const cooks = document.querySelector('#cooks');
  const top = scrollY + priceScene.getBoundingClientRect().top + priceDistance +
    cooks.getBoundingClientRect().top - priceLeaf.getBoundingClientRect().top - 14;
  window.scrollTo({top,behavior:'instant'});
}
window.addEventListener('load', () => requestAnimationFrame(openLinkedCooks));
window.addEventListener('hashchange', () => requestAnimationFrame(openLinkedCooks));
