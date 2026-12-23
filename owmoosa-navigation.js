(() => {
  const portal = document.getElementById('ow-portal');
  const archive = document.getElementById('ow-archive');
  const recentWorks = document.getElementById('archive-recent-works');
  const allProjects = document.getElementById('ow-all');
  const allGroups = document.getElementById('all-project-groups');
  const allCount = document.getElementById('all-project-count');
  const frame = document.getElementById('frame');
  const inside = frame.querySelector('.inside');
  const heading = inside.querySelector('h2');
  const galleryCollection = document.getElementById('gallery-collection');
  const galleryWorkCount = document.getElementById('gallery-work-count');
  const back = document.getElementById('back');
  const backArrow = back.querySelector('span');
  const projectTemplates = Array.from(inside.querySelectorAll('template[data-archive-category]'));

  const spaces = {
    projects: {
      label: 'WEB PROJECTS',
      title: '프로젝트 / 웹',
      description: '웹에서 직접 구현한 아이디어와 프로젝트를 소개합니다.'
    },
    project5: {
      label: 'APP PROJECTS',
      title: '프로젝트 / 앱',
      description: '앱 프로젝트와 새로운 앱 경험을 모아두는 공간입니다.'
    },
    brainstorm: {
      label: 'BRAINSTORMING',
      title: '브레인스토밍',
      description: 'AI와 미래에 대한 생각과 아이디어를 자유롭게 펼치는 공간입니다.'
    },
    project4: {
      label: 'INTERACTIVE GALLERY',
      title: '반응형갤러리',
      description: '움직임과 조작에 반응하는 인터랙티브 콘텐츠를 직접 경험해 보세요.'
    },
    images: {
      label: 'IMAGE GALLERY',
      title: '이미지갤러리',
      description: '이미지와 영상으로 표현한 다양한 시각 작업을 모아두는 공간입니다.'
    },
    project6: {
      label: 'SLOP GALLERY',
      title: '슬롭갤러리',
      description: 'AI로 만들어낸 즉흥적이고 실험적인 결과물을 모아두는 공간입니다.'
    }
  };

  let activeRoute = null;
  let archiveScroll = 0;
  let allScroll = 0;
  let returningToArchive = false;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  function getRoute() {
    const hash = window.location.hash.slice(1);
    if (!hash || hash === 'gate') return 'gate';
    if (hash === 'all') return 'all';
    if (Object.hasOwn(spaces, hash)) return hash;
    return 'archive';
  }

  function getProjectSources(key) {
    return projectTemplates
      .filter(template => template.dataset.archiveCategory === key)
      .flatMap(template => Array.from(template.content.querySelectorAll('a.project-card[href], a.storm-post-card[href]')));
  }

  function getProjectTitle(source) {
    const title = source.querySelector('.project-info strong') || source.querySelector('strong');
    return title?.textContent.trim() || source.textContent.trim();
  }

  function makeProjectArtwork(source, className) {
    const artwork = source.querySelector('.project-art, .storm-post-art');
    const art = document.createElement('span');
    art.className = className;
    art.setAttribute('aria-hidden', 'true');
    if (artwork) art.append(artwork.cloneNode(true));
    return art;
  }

  function renderRecentWorks() {
    const entries = Object.entries(spaces).flatMap(([key, space]) =>
      getProjectSources(key).map(source => ({
        source,
        category: space.title,
        updatedAt: Date.parse(source.dataset.updatedAt || '') || 0
      }))
    );
    entries.sort((first, second) => second.updatedAt - first.updatedAt);

    const recentCards = document.createDocumentFragment();
    for (const entry of entries.slice(0, 3)) {
      const card = document.createElement('a');
      card.className = 'archive-work-card';
      card.href = entry.source.getAttribute('href');
      const arrow = document.createElement('span');
      arrow.className = 'archive-room-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '↗';
      const category = document.createElement('small');
      category.textContent = entry.category;
      const title = document.createElement('strong');
      title.textContent = getProjectTitle(entry.source);
      card.append(makeProjectArtwork(entry.source, 'archive-work-art'), arrow, category, title);
      recentCards.append(card);
    }
    recentWorks.replaceChildren(recentCards);
  }

  function makeProjectCard(source) {
    const card = document.createElement('a');
    card.className = 'all-project-card';
    card.href = source.getAttribute('href');

    const copy = document.createElement('span');
    copy.className = 'all-project-copy';
    const title = document.createElement('strong');
    title.textContent = getProjectTitle(source);
    const description = document.createElement('span');
    description.textContent = source.querySelector('.project-info > span, .storm-post-card > span:last-child > span')?.textContent.trim() || '';
    copy.append(title);
    if (description.textContent) copy.append(description);
    card.append(makeProjectArtwork(source, 'all-project-art'), copy);
    return card;
  }

  function makeProjectCollection(sources) {
    if (sources.length) {
      const grid = document.createElement('div');
      grid.className = 'all-card-grid';
      for (const source of sources) grid.append(makeProjectCard(source));
      return grid;
    }
    const empty = document.createElement('p');
    empty.className = 'all-empty';
    empty.textContent = '아직 등록된 작업이 없습니다.';
    return empty;
  }

  function renderAllProjects() {
    const groups = document.createDocumentFragment();
    let total = 0;

    for (const [key, space] of Object.entries(spaces)) {
      const sources = getProjectSources(key);
      total += sources.length;

      const section = document.createElement('section');
      section.className = 'all-category';
      section.setAttribute('aria-labelledby', `all-heading-${key}`);
      const header = document.createElement('div');
      header.className = 'all-category-head';
      const headingGroup = document.createElement('div');
      const title = document.createElement('h2');
      title.id = `all-heading-${key}`;
      title.textContent = space.title;
      const count = document.createElement('span');
      count.className = 'all-category-summary';
      count.textContent = `${sources.length}개 작업`;
      headingGroup.append(title, count);
      const link = document.createElement('button');
      link.className = 'all-category-link';
      link.type = 'button';
      link.dataset.openSpace = key;
      link.textContent = '카테고리 보기 ↗';
      link.setAttribute('aria-label', `${space.title} 카테고리 보기`);
      header.append(headingGroup, link);
      section.append(header);

      section.append(makeProjectCollection(sources));
      groups.append(section);
    }

    allCount.textContent = `${total}개 작업`;
    allGroups.replaceChildren(groups);
  }

  function setSpace(key) {
    const space = spaces[key];
    frame.dataset.space = key;
    inside.querySelector('.eyebrow').textContent = space.label;
    heading.textContent = space.title;
    inside.querySelector('.inside-copy p').textContent = space.description;
    const sources = getProjectSources(key);
    galleryWorkCount.textContent = `${sources.length}개 작업`;
    galleryCollection.replaceChildren(makeProjectCollection(sources));
    const backDestination = history.state?.owmoosaFrom === 'all' ? '전체보기' : '아카이브';
    back.replaceChildren(backArrow, ` ${backDestination}로 돌아가기`);
    document.title = `${space.title} | OWMOOSA`;
  }

  function focusHeading(route) {
    const target = route === 'gate'
      ? document.getElementById('portal-enter')
      : route === 'archive' ? archive.querySelector('h1') : route === 'all' ? allProjects.querySelector('h1') : heading;
    if (!target) return;
    if (target.tagName !== 'BUTTON' && target.tagName !== 'A') target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }

  function renderRoute(focus = false) {
    const route = getRoute();
    const hash = window.location.hash.slice(1);
    const anchor = route === 'archive' && hash !== 'archive'
      ? document.getElementById(hash) : null;
    if (route === activeRoute) {
      if (anchor && archive.contains(anchor)) anchor.scrollIntoView({ block: 'start' });
      return;
    }
    returningToArchive = false;

    if (activeRoute === 'archive') archiveScroll = window.scrollY;
    if (activeRoute === 'all') allScroll = window.scrollY;
    if (route === 'gate' || activeRoute === 'gate') archiveScroll = allScroll = 0;
    portal.hidden = route !== 'gate';
    archive.hidden = route !== 'archive';
    allProjects.hidden = route !== 'all';
    frame.hidden = !Object.hasOwn(spaces, route);
    if (route !== 'archive') archive.classList.remove('is-arriving');
    document.body.dataset.owView = route === 'gate' || route === 'archive' || route === 'all' ? route : 'gallery';

    if (!frame.hidden) {
      frame.classList.add('is-inside');
      setSpace(route);
      inside.scrollTop = 0;
      back.hidden = false;
    } else {
      back.hidden = true;
      if (route === 'all') {
        renderAllProjects();
        document.title = '전체 작업 | OWMOOSA';
      } else document.title = route === 'gate' ? 'OWMOOSA — A Small World After Dark' : 'OWMOOSA — Personal AI Archive';
    }

    activeRoute = route;
    window.scrollTo({ top: route === 'archive' ? archiveScroll : route === 'all' ? allScroll : 0, behavior: 'auto' });
    if (anchor && archive.contains(anchor)) anchor.scrollIntoView({ block: 'start' });
    if (focus) focusHeading(route);
  }

  function navigate(route) {
    const url = `${location.pathname}${location.search}${route === 'gate' ? '' : `#${route}`}`;
    if (url !== `${location.pathname}${location.search}${location.hash}`) {
      history.pushState({ owmoosaFrom: activeRoute }, '', url);
    }
    if (route === 'archive') archiveScroll = 0;
    if (route === 'all') allScroll = 0;
    if (route === activeRoute && (route === 'archive' || route === 'all')) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      focusHeading(route);
      return;
    }
    renderRoute(true);
  }

  function returnToArchive() {
    if (returningToArchive) return;
    if (history.state?.owmoosaFrom === 'archive' || (activeRoute !== 'all' && history.state?.owmoosaFrom === 'all')) {
      returningToArchive = true;
      history.back();
    } else navigate('archive');
  }

  document.addEventListener('owmoosa:entered', () => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) archive.classList.add('is-arriving');
    navigate('archive');
  });
  archive.addEventListener('animationend', event => {
    if (event.animationName === 'archive-warp-arrival') archive.classList.remove('is-arriving');
  });
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest('[data-open-space], [data-route]');
    if (!button) return;
    const target = button.dataset.openSpace || button.dataset.route;
    if (target !== 'gate' && target !== 'archive' && target !== 'all' && !Object.hasOwn(spaces, target)) return;
    event.preventDefault();
    navigate(target);
  });
  back.addEventListener('click', returnToArchive);
  window.addEventListener('popstate', () => renderRoute(true));
  window.addEventListener('hashchange', () => renderRoute(true));
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && activeRoute && (activeRoute === 'all' || Object.hasOwn(spaces, activeRoute))) returnToArchive();
  });
  window.addEventListener('pointermove', event => {
    if (frame.hidden || !matchMedia('(pointer: fine)').matches) return;
    frame.style.setProperty('--x', ((event.clientX / innerWidth) - .5).toFixed(3));
    frame.style.setProperty('--y', ((event.clientY / innerHeight) - .5).toFixed(3));
  }, { passive: true });

  renderRecentWorks();
  renderRoute();
})();
