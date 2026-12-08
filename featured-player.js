(() => {
  const player = document.getElementById('featured-player');
  const link = player?.querySelector('.feature-play');
  link?.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const video = document.createElement('iframe');
    video.src = 'https://www.youtube-nocookie.com/embed/WcoBp_fkn1U?autoplay=1&playsinline=1';
    video.title = 'Why Do We Use? | Official music video';
    video.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen; web-share';
    video.allowFullscreen = true;
    video.referrerPolicy = 'strict-origin-when-cross-origin';
    player.replaceChildren(video);
    video.focus();
  });
})();
