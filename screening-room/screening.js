import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const client = createClient(
  'https://fhugcetgcomvdxwubpbr.supabase.co',
  'sb_publishable_cTTJrHCH3lvRlygzckkclQ_O5Pe2yQb',
);
const byId = (id) => document.getElementById(id);
const enter = byId('enter');
const signIn = byId('sign-in');
const signOut = byId('sign-out');
const premiere = byId('premiere');
const play = byId('play');
const player = byId('player');
const feedback = byId('feedback');
const status = byId('status');

enter.onclick = () => {
  enter.hidden = true;
  signIn.hidden = false;
  byId('email').focus();
};

signIn.onsubmit = async (event) => {
  event.preventDefault();
  const { error } = await client.auth.signInWithOtp({
    email: byId('email').value.trim().toLowerCase(),
    options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname },
  });
  status.textContent = error
    ? 'Could not send a sign-in link. Check your invitation address or contact the studio.'
    : 'Check your email for a sign-in link.';
};

signOut.onclick = async () => {
  const { error } = await client.auth.signOut();
  if (error) status.textContent = 'Could not sign out. Please try again.';
  else location.reload();
};

async function openRoom(session) {
  signOut.hidden = false;
  const { data: member, error: memberError } = await client.rpc('is_screening_member');
  if (memberError || !member) {
    status.textContent = memberError ? 'The Screening Room is unavailable.' : 'This account has no Screening Room invitation.';
    return;
  }
  const { data: current, error } = await client.from('screening_premieres')
    .select('id, title, kind, object_path').maybeSingle();
  if (error || !current) {
    status.textContent = error ? 'The Screening Room is unavailable.' : 'There is no premiere open right now.';
    return;
  }
  const { data: initial, error: lookupError } = await client.from('screening_feedback')
    .select('premiere_id').eq('premiere_id', current.id).maybeSingle();
  if (lookupError) {
    status.textContent = 'Could not load your feedback status. Please refresh.';
    return;
  }
  let canReplay = Boolean(initial);
  const watchedKey = `wfs-first-play:${session.user.id}:${current.id}`;
  const video = current.kind === 'video';
  byId('room').textContent = video ? 'Video Room · Now Screening' : 'Audio Room · Now Screening';
  byId('title').textContent = current.title;
  byId('prompt').textContent = video
    ? 'What stood out about the opening, pacing, and how the visuals fit the music?'
    : 'What stuck with you, and what would you change?';
  premiere.hidden = false;
  play.textContent = canReplay ? 'Replay premiere' : 'Play premiere';
  if (!canReplay && localStorage.getItem(watchedKey)) {
    play.hidden = true;
    feedback.hidden = false;
  }

  play.onclick = async () => {
    play.disabled = true;
    const { data, error: mediaError } = await client.storage.from('wfs-premieres')
      .createSignedUrl(current.object_path, 600);
    play.disabled = false;
    if (mediaError) {
      status.textContent = 'Playback is unavailable. The premiere may have closed.';
      return;
    }
    status.textContent = '';
    const media = document.createElement(video ? 'video' : 'audio');
    media.controls = true;
    media.controlsList = 'nodownload';
    media.playsInline = true;
    media.src = data.signedUrl;
    play.hidden = true;
    player.replaceChildren(media);
    media.addEventListener('ended', () => {
      player.replaceChildren();
      if (canReplay) play.hidden = false;
      else {
        localStorage.setItem(watchedKey, 'yes');
        feedback.hidden = false;
        byId('rating').focus();
      }
    }, { once: true });
    media.addEventListener('error', () => {
      player.replaceChildren();
      play.hidden = false;
      status.textContent = 'The file could not be played. Please try again.';
    }, { once: true });
    await media.play().catch(() => { status.textContent = 'Press Play in the player to begin.'; });
  };

  feedback.onsubmit = async (event) => {
    event.preventDefault();
    const submit = feedback.querySelector('button');
    submit.disabled = true;
    const { error: saveError } = await client.from('screening_feedback').insert({
      premiere_id: current.id,
      rating: Number(byId('rating').value),
      thoughts: byId('thoughts').value.trim(),
    });
    submit.disabled = false;
    if (saveError) {
      status.textContent = 'Initial Thoughts could not be saved. Check your response and try again, or refresh if you already submitted it.';
      return;
    }
    canReplay = true;
    feedback.hidden = true;
    play.textContent = 'Replay premiere';
    play.hidden = false;
    status.textContent = 'Initial Thoughts saved. Replay is now available.';
    play.focus();
  };
}

const { data: { session }, error } = await client.auth.getSession();
if (error) status.textContent = 'Your sign-in link could not be opened. Request a fresh link.';
if (session) {
  enter.hidden = true;
  await openRoom(session);
} else enter.disabled = false;
