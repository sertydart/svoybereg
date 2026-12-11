(() => {
  'use strict';

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Scroll reveal ---------- */
  const revealEls = document.querySelectorAll('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach((el) => io.observe(el));
  }

  /* ---------- Animated counters ---------- */
  const counters = document.querySelectorAll('[data-count]');
  const runCounter = (el) => {
    const target = Number(el.dataset.count) || 0;
    if (reduceMotion) {
      el.textContent = String(target);
      return;
    }
    const duration = 1400;
    const start = performance.now();
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      el.textContent = String(Math.round(target * ease(p)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  if (!('IntersectionObserver' in window)) {
    counters.forEach(runCounter);
  } else {
    const countIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        runCounter(entry.target);
        countIO.unobserve(entry.target);
      });
    }, { threshold: 0.5 });
    counters.forEach((el) => countIO.observe(el));
  }

  /* ---------- Sticky horizontal gallery ---------- */
  const works = document.getElementById('works');
  const track = works && works.querySelector('.works__track');
  const viewport = works && works.querySelector('.works__viewport');

  if (works && track && viewport) {
    const desktop = matchMedia('(min-width: 900px)');
    const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

    let distance = 0;
    let x = 0;
    let dragging = false;
    let dragStartX = 0;
    let dragStartPos = 0;
    let layoutRaf = 0;

    const setX = (value) => {
      x = value;
      track.style.transform = `translate3d(${-value}px, 0, 0)`;
    };

    const scrollX = () => {
      const total = works.offsetHeight - window.innerHeight;
      if (total <= 0) return 0;
      const progress = clamp(-works.getBoundingClientRect().top / total, 0, 1);
      return progress * distance;
    };

    const layout = () => {
      if (!desktop.matches || reduceMotion) {
        works.style.height = '';
        track.style.transform = '';
        distance = 0;
        return;
      }
      works.style.height = '';
      distance = Math.max(0, track.scrollWidth - viewport.clientWidth);
      works.style.height = distance > 0 ? `${distance + window.innerHeight}px` : '';
      setX(scrollX());
    };

    const scheduleLayout = () => {
      if (layoutRaf) return;
      layoutRaf = requestAnimationFrame(() => {
        layoutRaf = 0;
        layout();
      });
    };

    window.addEventListener('scroll', () => {
      if (!desktop.matches || reduceMotion || dragging) return;
      setX(scrollX());
    }, { passive: true });

    window.addEventListener('resize', scheduleLayout);
    desktop.addEventListener('change', scheduleLayout);
    layout();

    track.addEventListener('pointerdown', (e) => {
      if (!desktop.matches || reduceMotion || e.button !== 0 || distance <= 0) return;
      dragging = true;
      dragStartX = e.clientX;
      dragStartPos = x;
      track.classList.add('is-dragging');
      track.setPointerCapture(e.pointerId);
    });

    track.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      setX(clamp(dragStartPos + (dragStartX - e.clientX), 0, distance));
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      track.classList.remove('is-dragging');
      const total = works.offsetHeight - window.innerHeight;
      if (total <= 0 || distance <= 0) return;
      // Пересчитываем позицию страницы, чтобы галерея не «прыгнула»
      const top = window.scrollY + works.getBoundingClientRect().top;
      window.scrollTo({ top: top + (x / distance) * total });
    };

    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    track.addEventListener('dragstart', (e) => e.preventDefault());
  }

  /* ---------- Booking calculator ---------- */
  const HOUSES = {
    small: { label: 'Малый домик', cap: 3, weekday: 7700, weekend: 8800 },
    big1: { label: 'Большой №1', cap: 4, weekday: 8700, weekend: 9800 },
    big2: { label: 'Большой №2', cap: 4, weekday: 8700, weekend: 9800 }
  };
  const EXTRA_GUEST = 1000;
  const PET = 1000;

  const form = document.getElementById('bookForm');
  if (form) {
    const houseSelect = document.getElementById('houseSelect');
    const dateIn = document.getElementById('dateIn');
    const dateOut = document.getElementById('dateOut');
    const guestValue = document.getElementById('guestValue');
    const guestMinus = document.getElementById('guestMinus');
    const guestPlus = document.getElementById('guestPlus');
    const petToggle = document.getElementById('petToggle');
    const sumNight = document.getElementById('sumNight');
    const sumTotal = document.getElementById('sumTotal');
    const sumLabel = form.querySelector('.book__sum-label');
    const breakdown = document.getElementById('breakdown');
    const nameInput = document.getElementById('nameInput');
    const phoneInput = document.getElementById('phoneInput');
    const toast = document.getElementById('toast');
    const extras = [...form.querySelectorAll('[data-extra]')];

    const money = (n) => n.toLocaleString('ru-RU') + ' ₽';
    const isWeekend = (date) => date.getDay() === 5 || date.getDay() === 6;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const iso = (d) => d.toISOString().slice(0, 10);

    dateIn.min = iso(today);
    dateOut.min = iso(new Date(today.getTime() + 86400000));
    dateIn.value = iso(new Date(today.getTime() + 86400000));
    dateOut.value = iso(new Date(today.getTime() + 3 * 86400000));

    const guests = () => Number(guestValue.textContent);
    const house = () => HOUSES[houseSelect.value];
    const nights = () => {
      if (!dateIn.value || !dateOut.value) return 0;
      const a = new Date(dateIn.value + 'T00:00:00');
      const b = new Date(dateOut.value + 'T00:00:00');
      return Math.max(0, Math.round((b - a) / 86400000));
    };

    const syncGuests = () => {
      const max = house().cap;
      const g = Math.min(Math.max(guests(), 2), max);
      guestValue.textContent = String(g);
      guestMinus.disabled = g <= 2;
      guestPlus.disabled = g >= max;
    };

    const syncExtras = () => {
      // Банный чан есть только у Малого домика и Большого №1
      const chan = extras.find((el) => el.dataset.extra === 'chan');
      const allowed = houseSelect.value !== 'big2';
      chan.disabled = !allowed;
      if (!allowed) chan.checked = false;
    };

    const calc = () => {
      const n = nights();
      const h = house();
      const g = guests();
      const extraGuests = Math.max(0, g - 2);
      let stay = 0;
      const weekendNights = [];
      for (let i = 0; i < n; i++) {
        const d = new Date(dateIn.value + 'T00:00:00');
        d.setDate(d.getDate() + i);
        const weekend = isWeekend(d);
        if (weekend) weekendNights.push(d);
        stay += (weekend ? h.weekend : h.weekday) + extraGuests * EXTRA_GUEST;
      }

      const selected = extras.filter((el) => el.checked && !el.disabled);
      const extrasSum = selected.reduce((sum, el) => sum + Number(el.dataset.price || 0), 0);
      const petSum = petToggle.checked ? PET : 0;
      const total = stay + extrasSum + petSum;

      // За сутки показываем цену первой ночи
      const firstDate = dateIn.value ? new Date(dateIn.value + 'T00:00:00') : null;
      if (n > 0 && firstDate) {
        const perNight = (isWeekend(firstDate) ? h.weekend : h.weekday) + extraGuests * EXTRA_GUEST;
        sumLabel.textContent = 'Примерно за поездку';
        sumNight.textContent = money(total);
        sumTotal.textContent = `${money(perNight)} за сутки · ${n} ${n === 1 ? 'ночь' : n < 5 ? 'ночи' : 'ночей'}`;
      } else {
        sumLabel.textContent = 'Примерно за сутки';
        sumNight.textContent = money(h.weekday + extraGuests * EXTRA_GUEST);
        sumTotal.textContent = 'Выберите даты, чтобы увидеть итог';
      }

      const rows = [];
      if (n > 0) {
        rows.push([`Проживание · ${n} ${n === 1 ? 'ночь' : n < 5 ? 'ночи' : 'ночей'}`, money(stay)]);
        if (weekendNights.length) rows.push(['из них выходные', `${weekendNights.length} ${weekendNights.length === 1 ? 'ночь' : 'ночи'}`]);
      }
      if (extraGuests > 0) rows.push([`Доп. гости · ${extraGuests}`, money(extraGuests * EXTRA_GUEST * Math.max(n, 1))]);
      if (petSum) rows.push(['Питомец', money(petSum)]);
      selected.forEach((el) => {
        const label = el.parentElement.textContent.trim().split(' · ')[0];
        rows.push([label, Number(el.dataset.price) ? money(Number(el.dataset.price)) : 'по запросу']);
      });

      breakdown.innerHTML = rows.map(([k, v]) => `<li><span>${k}</span><span>${v}</span></li>`).join('');
    };

    const refresh = () => {
      syncGuests();
      syncExtras();
      calc();
    };

    let toastTimer = 0;
    const showToast = (title, text) => {
      toast.querySelector('strong').textContent = title;
      toast.querySelector('p').textContent = text;
      toast.classList.add('is-visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 5000);
    };

    houseSelect.addEventListener('change', refresh);
    petToggle.addEventListener('change', calc);
    dateIn.addEventListener('change', () => {
      if (dateOut.value && dateIn.value >= dateOut.value) {
        const next = new Date(dateIn.value + 'T00:00:00');
        next.setDate(next.getDate() + 1);
        dateOut.value = iso(next);
      }
      calc();
    });
    dateOut.addEventListener('change', calc);
    guestMinus.addEventListener('click', () => {
      guestValue.textContent = String(Math.max(2, guests() - 1));
      refresh();
    });
    guestPlus.addEventListener('click', () => {
      guestValue.textContent = String(Math.min(house().cap, guests() + 1));
      refresh();
    });
    extras.forEach((el) => el.addEventListener('change', calc));

    phoneInput.addEventListener('input', () => {
      let digits = phoneInput.value.replace(/\D/g, '');
      if (digits.startsWith('8')) digits = '7' + digits.slice(1);
      if (!digits.startsWith('7')) digits = '7' + digits;
      digits = digits.slice(0, 11);
      let out = '+7';
      if (digits.length > 1) out += ' ' + digits.slice(1, 4);
      if (digits.length > 4) out += '-' + digits.slice(4, 7);
      if (digits.length > 7) out += '-' + digits.slice(7, 9);
      if (digits.length > 9) out += '-' + digits.slice(9, 11);
      phoneInput.value = digits.length > 1 ? out : '';
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (nights() < 1) {
        showToast('Проверьте даты', 'Дата выезда должна быть позже даты заезда.');
        dateOut.focus();
        return;
      }
      if (!nameInput.value.trim()) {
        showToast('Как вас зовут?', 'Укажите имя, чтобы мы знали, к кому обращаться.');
        nameInput.focus();
        return;
      }
      if (phoneInput.value.replace(/\D/g, '').length < 11) {
        showToast('Проверьте телефон', 'Введите номер в формате +7 999 123-45-67.');
        phoneInput.focus();
        return;
      }
      showToast('Заявка отправлена', `${house().label} · ${dateIn.value} — ${dateOut.value}. Мы свяжемся с вами в течение дня.`);
      form.reset();
      guestValue.textContent = '2';
      dateIn.value = iso(new Date(today.getTime() + 86400000));
      dateOut.value = iso(new Date(today.getTime() + 3 * 86400000));
      refresh();
    });

    /* Кнопки «Выбрать» в карточках домиков */
    document.querySelectorAll('[data-house]').forEach((btn) => {
      btn.addEventListener('click', () => {
        houseSelect.value = btn.dataset.house;
        refresh();
        document.getElementById('booking').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      });
    });

    refresh();
  }

  /* ---------- Mood picker ---------- */
  const MOODS = {
    romance: {
      title: 'Романтика',
      combo: 'Малый домик + банный чан + хвоя и цитрусы',
      note: 'Вечер вдвоём у воды: горячий чан, ароматный пар и тишина. Можно добавить проектор для кино на террасе.'
    },
    birthday: {
      title: 'День рождения',
      combo: 'Большой №1 + чан + проектор + подарок',
      note: 'Большой домик с выходом к чану, кино на улице и небольшой подарок от «Своего берега» имениннику.'
    },
    holidays: {
      title: 'Праздники',
      combo: 'Большой №2 + баня 2 часа + проектор + украшение чана',
      note: 'Компания до четырёх гостей: парная на берегу, чан с хвоей и цитрусами и киновечер под открытым небом.'
    },
    family: {
      title: 'Семейный отдых',
      combo: 'Малый домик + баня + мангальная зона + проектор',
      note: 'Спокойные дни у воды: своя мангальная зона, баня на берегу и вечерний мультфильм на большом экране.'
    }
  };

  const moodRoot = document.getElementById('mood');
  const moodResult = document.getElementById('mood-result');
  if (moodRoot && moodResult) {
    const moodButtons = [...moodRoot.querySelectorAll('[data-mood]')];

    moodButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const data = MOODS[btn.dataset.mood];
        if (!data) return;
        moodButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        moodResult.innerHTML = `
          <article class="mood__card">
            <p class="eyebrow">Комплекс</p>
            <h3 class="mood__card-title">${data.title}</h3>
            <p class="mood__combo">${data.combo}</p>
            <p class="mood__note">${data.note}</p>
            <a class="btn btn--dark mood__link" href="#booking">Перейти к бронированию</a>
          </article>`;
      });
    });
  }

  /* ---------- 2GIS map (tiles) ---------- */
  const mapEl = document.getElementById('map');
  if (mapEl) {
    const MAP_LON = 56.3121004;
    const MAP_LAT = 58.1674858;
    const TILE = (x, y, z) => `https://tile2.maps.2gis.com/tiles?x=${x}&y=${y}&z=${z}`;
    const tilesEl = mapEl.querySelector('[data-map-tiles]');
    const markerEl = mapEl.querySelector('[data-map-marker]');
    const state = { z: 16, cx: 0, cy: 0 };

    const lonToX = (lon, z) => ((lon + 180) / 360) * 256 * Math.pow(2, z);
    const latToY = (lat, z) => {
      const r = (lat * Math.PI) / 180;
      return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 256 * Math.pow(2, z);
    };

    state.cx = lonToX(MAP_LON, state.z);
    state.cy = latToY(MAP_LAT, state.z);

    const render = () => {
      const w = mapEl.clientWidth;
      const h = mapEl.clientHeight;
      const size = 256;
      const count = Math.pow(2, state.z);
      const left = state.cx - w / 2;
      const top = state.cy - h / 2;
      const x0 = Math.floor(left / size);
      const x1 = Math.floor((left + w) / size);
      const y0 = Math.floor(top / size);
      const y1 = Math.floor((top + h) / size);
      let html = '';
      for (let tx = x0; tx <= x1; tx++) {
        for (let ty = y0; ty <= y1; ty++) {
          if (ty < 0 || ty >= count) continue;
          const wrapX = ((tx % count) + count) % count;
          html += `<img src="${TILE(wrapX, ty, state.z)}" alt="" loading="lazy" draggable="false" style="left:${tx * size - left}px;top:${ty * size - top}px">`;
        }
      }
      tilesEl.innerHTML = html;
      if (markerEl) {
        // Метка привязана к координатам: при сдвиге карты уезжает вместе с точкой
        tilesEl.appendChild(markerEl);
        markerEl.style.left = `${lonToX(MAP_LON, state.z) - left}px`;
        markerEl.style.top = `${latToY(MAP_LAT, state.z) - top}px`;
      }
    };

    let start = null;
    mapEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('[data-map-zoom]')) return;
      start = { x: e.clientX, y: e.clientY, cx: state.cx, cy: state.cy };
      mapEl.classList.add('is-dragging');
      mapEl.setPointerCapture(e.pointerId);
    });
    mapEl.addEventListener('pointermove', (e) => {
      if (!start) return;
      tilesEl.style.transform = `translate(${e.clientX - start.x}px, ${e.clientY - start.y}px)`;
    });
    const endPan = (e) => {
      if (!start) return;
      state.cx = start.cx - (e.clientX - start.x);
      state.cy = start.cy - (e.clientY - start.y);
      start = null;
      tilesEl.style.transform = '';
      mapEl.classList.remove('is-dragging');
      render();
    };
    mapEl.addEventListener('pointerup', endPan);
    mapEl.addEventListener('pointercancel', endPan);

    mapEl.querySelectorAll('[data-map-zoom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dir = Number(btn.dataset.mapZoom);
        const next = Math.min(18, Math.max(12, state.z + dir));
        if (next === state.z) return;
        const ratio = Math.pow(2, next - state.z);
        state.z = next;
        state.cx *= ratio;
        state.cy *= ratio;
        render();
      });
    });

    render();
    window.addEventListener('resize', render);
  }
})();
