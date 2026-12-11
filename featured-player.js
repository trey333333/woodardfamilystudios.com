(() => {
  const player = document.getElementById('featured-player');
  const link = player?.querySelector('.feature-play');
  const { videoId, videoTitle } = player?.dataset ?? {};
  if (!/^[\w-]{11}$/.test(videoId) || !videoTitle) return;
  link?.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const video = document.createElement('iframe');
    video.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1`;
    video.title = `${videoTitle} | Official music video`;
    video.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen; web-share';
    video.allowFullscreen = true;
    video.referrerPolicy = 'strict-origin-when-cross-origin';
    player.replaceChildren(video);
    video.focus();
  });
})();
