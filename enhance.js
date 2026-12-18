(() => {
  const hero = document.getElementById('hero')
  if (!hero || hero.dataset.ready) return
  hero.dataset.ready = 'true'
  const menu = document.getElementById('menu')
  hero.querySelector('.hamburger').onclick = () => menu.showModal()
  menu.addEventListener('click', e => {
    if (e.target === menu || e.target.closest('a')) menu.close()
  })

  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const pause = hero.querySelector('.pause')
  const room = hero.querySelector('.room')
  const page = document.querySelector('.page')
  const progress = page.querySelector('.playhead')
  const cues = [...page.querySelectorAll('[data-cue]')]
  const visible = new Set()
  const played = new Set()
  let paused = false, inView = true, transition, frame = 0

  function scrollEffects() {
    frame = 0
    if (!page.classList.contains('moving')) return
    const range = document.documentElement.scrollHeight - innerHeight
    const fraction = Math.min(1, Math.max(0, scrollY / Math.max(1, range)))
    const positions = []
    for (const el of visible) {
      if (el.dataset.cue !== 'photo' && el.dataset.cue !== 'dawn') continue
      const r = el.getBoundingClientRect()
      positions.push([el, Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)))])
    }
    progress.style.transform = 'scaleX(' + fraction + ')'
    for (const [el, t] of positions) {
      if (el.dataset.cue === 'photo') el.style.setProperty('--drift', (t-.5)*13 + '%')
      else {
        const sweep = Math.min(65, innerWidth * .087)
        el.style.setProperty('--angle', ((t * 2 - 1) * sweep) + 'deg')
      }
    }
  }
  function requestEffects() {
    if (!frame && page.classList.contains('moving')) frame = requestAnimationFrame(scrollEffects)
  }
  window.addEventListener('scroll', requestEffects, {passive:true})
  window.addEventListener('resize', requestEffects)

  // An entrance plays once per downward pass. Ambient details run only in view.
  const compact = matchMedia('(max-width:760px), (max-height:500px) and (orientation:landscape)')
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting, boundingClientRect} of entries) {
      target.classList.toggle('onstage', isIntersecting)
      if (isIntersecting) {
        visible.add(target)
        if (!played.has(target) && page.classList.contains('moving')) target.classList.add('enter')
        played.add(target)
      } else {
        visible.delete(target)
        target.classList.remove('enter')
        if (boundingClientRect.top > 0) played.delete(target)
      }
    }
    requestEffects()
  }, {rootMargin: compact.matches ? '0px 0px -74px 0px' : '0px'})
  cues.forEach(el => observer.observe(el))
  function updateMotion() {
    const stop = paused || !inView || motion.matches || document.hidden
    hero.classList.toggle('paused', stop)
    const run = !paused && !motion.matches && !document.hidden
    page.classList.toggle('moving', run)
    if (!run) {
      for (const target of visible) target.classList.remove('enter')
    } else requestEffects()
    if (stop) transition?.cancel()
    pause.setAttribute('aria-pressed', String(paused))
    pause.title = paused ? 'ページの動きを再開する' : 'ページの動きを止める'
    pause.setAttribute('aria-label', pause.title)
  }
  pause.onclick = () => {
    paused = !paused
    if (paused) {
      // Finish the entrance so a quick pause never leaves a half-hidden logo.
      for (const a of hero.getAnimations({subtree:true})) {
        if (['light','unfold','dial','flash','drop','hit','rise','waveIn'].includes(a.animationName)) a.finish()
      }
    }
    updateMotion()
  }
  document.addEventListener('visibilitychange', updateMotion)
  motion.addEventListener('change', updateMotion)
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    hero.classList.toggle('reading', entry.intersectionRatio <= .22)
    updateMotion()
  }, {threshold:[0,.22]}).observe(hero)
  updateMotion()

  // Match the static preview's relative paths and the exported site's root paths.
  const photos = JSON.parse(hero.querySelector('.slides').dataset.gallery)
  const status = document.getElementById('photo-status')
  let displayed = 0, requested = 0, token = 0
  async function changePhoto(step) {
    const id = ++token
    requested = (requested + step + photos.length) % photos.length
    const next = photos[requested]
    const image = new Image()
    image.sizes = room.sizes
    image.srcset = next.srcset
    image.src = next.src
    status.textContent = ''
    try {
      await image.decode()
    } catch {
      if (id !== token) return
      requested = displayed
      status.textContent = '写真を読み込めませんでした。'
      return
    }
    if (id !== token) return
    displayed = requested
    room.srcset = next.srcset
    room.src = next.src
    room.alt = next.alt
    room.height = next.height
    room.dataset.photo = next.name
    hero.querySelector('.slides b').textContent = String(displayed+1).padStart(2,'0')
    transition?.cancel()
    if (!hero.classList.contains('paused')) {
      transition = room.animate([{ opacity:.15, scale:1.06 }, { opacity:1, scale:1 }], {duration:630, easing:'ease-out'})
    }
  }
  hero.querySelectorAll('[data-shift]').forEach(button => {
    button.onclick = () => changePhoto(Number(button.dataset.shift))
  })
})()
