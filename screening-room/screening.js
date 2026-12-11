import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const roomUrl = 'https://woodardfamilystudios.com/screening-room/';
const ticket = new URLSearchParams(location.search).get('premiere');
const validTicket = ticket !== null && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ticket);
const signInRedirect = validTicket ? `${roomUrl}?premiere=${ticket}` : roomUrl;
const callback = new URLSearchParams(location.hash.slice(1));
const query = new URLSearchParams(location.search);
const callbackError = callback.get('error_code') ?? query.get('error_code') ?? callback.get('error') ?? query.get('error');
if (callbackError) {
  for (const key of ['error_code', 'error', 'error_description']) query.delete(key);
  history.replaceState(history.state, '', location.pathname + (query.size ? '?' + query.toString() : ''));
}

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
const sendLink = signIn.querySelector('button');
const codeForm = byId('code-sign-in');
const showCode = byId('show-code');
const codeEmail = byId('code-email');
const codeInput = byId('sign-in-code');
const verifyCode = codeForm.querySelector('button');

function openCodeForm() {
  if (!codeEmail.value) codeEmail.value = byId('email').value.trim().toLowerCase();
  codeForm.hidden = false;
  showCode.hidden = true;
  (codeEmail.value ? codeInput : codeEmail).focus();
}
showCode.onclick = openCodeForm;

codeForm.onsubmit = async (event) => {
  event.preventDefault();
  if (verifyCode.disabled) return;
  verifyCode.disabled = true;
  status.textContent = 'Checking your code…';
  try {
    const { data, error } = await client.auth.verifyOtp({
      email: codeEmail.value.trim().toLowerCase(),
      token: codeInput.value.trim(),
      type: 'email',
    });
    if (error || !data?.session) {
      status.textContent = 'That code could not be used. Request a new email and use the code from the newest message.';
      return;
    }
    codeInput.value = '';
    codeForm.hidden = true;
    signIn.hidden = true;
    showCode.hidden = true;
    await openRoom(data.session);
  } catch {
    status.textContent = 'Could not finish sign-in. Check your connection and try again.';
    codeForm.hidden = false;
    signIn.hidden = false;
  } finally {
    verifyCode.disabled = false;
  }
};

const profileFields = document.createElement('fieldset');
profileFields.hidden = true;
profileFields.disabled = true;
profileFields.style.cssText = 'min-inline-size:0;margin:12px 0 4px;padding:12px 16px;border:1px solid #9d774d;border-radius:6px;display:grid;gap:8px';
const profileTitle = document.createElement('legend');
profileTitle.textContent = 'About You';
const profileHint = document.createElement('small');
profileHint.id = 'profile-hint';
profileHint.textContent = 'We only ask once. Your name is saved with your private studio feedback and linked to the email you used to sign in.';
const nameLabel = document.createElement('label');
nameLabel.htmlFor = 'profile-display-name';
nameLabel.textContent = 'Your name';
const profileName = document.createElement('input');
profileName.id = 'profile-display-name';
profileName.type = 'text';
profileName.autocomplete = 'name';
profileName.maxLength = 100;
profileName.required = true;
profileName.setAttribute('aria-describedby', profileHint.id);
profileName.addEventListener('input', () => profileName.setCustomValidity(''));
profileFields.append(profileTitle, profileHint, nameLabel, profileName);
feedback.prepend(profileFields);

function showSignIn() {
  enter.hidden = true;
  signIn.hidden = false;
  showCode.hidden = false;
  byId('email').focus();
}
enter.onclick = showSignIn;

signIn.onsubmit = async (event) => {
  event.preventDefault();
  if (sendLink.disabled) return;
  sendLink.disabled = true;
  status.textContent = 'Sending your sign-in link…';
  let retryAfter = 0;
  try {
    const { error } = await client.auth.signInWithOtp({
      email: byId('email').value.trim().toLowerCase(),
      options: { shouldCreateUser: false, emailRedirectTo: signInRedirect },
    });
    if (!error) {
      retryAfter = 60000;
      status.textContent = 'Open the newest sign-in email. Use its button, or choose ‘Use an email code instead’ here. You can request another in one minute.';
    } else if (error.status === 429 || error.code === 'over_email_send_rate_limit') {
      retryAfter = 60000;
      status.textContent = 'Too many sign-in requests. Check for an earlier email or try again in a minute.';
    } else {
      status.textContent = 'Could not send a sign-in link. Check your invitation address or contact the studio.';
    }
  } catch {
    status.textContent = 'Could not reach the sign-in service. Please try again.';
  } finally {
    if (retryAfter) setTimeout(() => { sendLink.disabled = false; }, retryAfter);
    else sendLink.disabled = false;
  }
};

signOut.onclick = async () => {
  const { error } = await client.auth.signOut();
  if (error) status.textContent = 'Could not sign out. Please try again.';
  else location.reload();
};

async function showListeningForm(premiereId, listenerId) {
  const form = byId('listening-feedback');
  const fields = byId('listening-questions');
  const message = byId('listening-status');
  const { data: submitted, error } = await client.from('screening_listening_feedback')
    .select('premiere_id').eq('premiere_id', premiereId).eq('listener_id', listenerId).maybeSingle();
  if (error) {
    status.textContent = 'Replay is available. The listening form could not be loaded.';
    return;
  }
  if (submitted) {
    byId('listening-saved').hidden = false;
    return;
  }

  const ratings = {
    enjoyment: 'Overall enjoyment',
    memorable: 'How memorable was the song?',
    listen_again: 'How likely are you to listen again?',
    vocal_clarity: 'How clearly do the vocals or lyrics come through?',
    recommend: 'Would you recommend this song?',
    playlist: 'Would you add it to your playlist?',
  };
  const notes = {
    feeling: 'How did the song make you feel?',
    favorite_moment: 'Which moment stayed with you most, and why?',
    attention: 'Did any part lose your attention or feel unclear?',
    suggested_change: 'What one thing would you change before release?',
  };

  const addFields = (headingText, questions, numeric) => {
    const heading = document.createElement('h4');
    heading.textContent = headingText;
    fields.append(heading);
    for (const [name, question] of Object.entries(questions)) {
      const input = document.createElement(numeric ? 'input' : 'textarea');
      input.name = name;
      input.id = `listening-${name}`;
      if (numeric) {
        input.type = 'number';
        input.min = '1';
        input.max = '10';
        input.step = '1';
      } else input.maxLength = 1500;
      const label = document.createElement('label');
      label.htmlFor = input.id;
      label.textContent = question;
      fields.append(label, input);
    }
  };

  fields.replaceChildren();
  addFields('Quick Ratings', ratings, true);
  addFields('Listening Notes', notes, false);
  byId('playback').classList.add('replay-dock');
  form.hidden = false;

  form.onsubmit = async (event) => {
    event.preventDefault();
    const submit = form.querySelector('button');
    if (submit.disabled) return;
    const answers = Object.fromEntries(
      Array.from(new FormData(form), ([name, value]) => [name, value.trim()])
        .filter(([, value]) => value)
        .map(([name, value]) => [name, Object.hasOwn(ratings, name) ? Number(value) : value]),
    );
    if (!Object.keys(answers).length) {
      message.textContent = 'Answer at least one question before saving.';
      return;
    }
    submit.disabled = true;
    const { error: saveError } = await client.from('screening_listening_feedback').insert({
      premiere_id: premiereId,
      answers,
    });
    submit.disabled = false;
    if (saveError && saveError.code !== '23505') {
      message.textContent = 'Could not save your listening feedback. Your answers are still here. Please try again.';
      return;
    }
    form.hidden = true;
    byId('playback').classList.remove('replay-dock');
    const confirmation = byId('listening-saved');
    confirmation.textContent = saveError ? 'Your listening feedback was already submitted.' : 'Thank you. Your listening feedback is saved.';
    confirmation.hidden = false;
  };
}

async function openRoom(session) {
  signOut.hidden = false;
  const { data: member, error: memberError } = await client.rpc('is_screening_member');
  if (memberError || !member) {
    status.textContent = memberError ? 'The Screening Room is unavailable.' : 'This account has no Screening Room invitation.';
    return;
  }
  const query = client.from('screening_premieres')
    .select('id, title, kind, object_path').eq('is_open', true);
  if (validTicket) query.eq('id', ticket);
  const { data: current, error } = await query.maybeSingle();
  if (error || !current) {
    status.textContent = error ? 'The Screening Room is unavailable.'
      : validTicket ? 'This premiere is closed or is no longer available.'
      : 'There is no premiere open right now.';
    return;
  }
  const { data: initial, error: lookupError } = await client.from('screening_feedback')
    .select('premiere_id').eq('premiere_id', current.id).eq('listener_id', session.user.id).maybeSingle();
  if (lookupError) {
    status.textContent = 'Could not load your feedback status. Please refresh.';
    return;
  }
  let canReplay = Boolean(initial);
  let needsProfile = false;

  async function showInitialFeedback() {
    status.textContent = 'Loading your feedback form…';
    try {
      const { data: profile, error: profileError } = await client.from('screening_guest_profiles')
        .select('user_id').eq('user_id', session.user.id).maybeSingle();
      if (profileError) throw profileError;
      needsProfile = !profile;
      profileFields.disabled = !needsProfile;
      profileFields.hidden = !needsProfile;
      status.textContent = '';
      feedback.hidden = false;
      (needsProfile ? profileName : byId('rating')).focus();
    } catch {
      status.textContent = 'Could not load your feedback form. Refresh to try again; you won’t have to replay.';
    }
  }
  const watchedKey = `wfs-first-play:${session.user.id}:${current.id}`;
  const video = current.kind === 'video';
  byId('room').textContent = video ? 'Video Room · Now Screening' : 'Audio Room · Now Screening';
  byId('title').textContent = current.title;
  byId('prompt').textContent = video
    ? 'What stood out about the opening, pacing, and how the visuals fit the music?'
    : 'What stuck with you, and what would you change?';
  premiere.hidden = false;
  play.textContent = canReplay ? 'Replay premiere' : 'Play premiere';
  if (canReplay && !video) await showListeningForm(current.id, session.user.id);
  if (!canReplay && localStorage.getItem(watchedKey)) {
    play.hidden = true;
    await showInitialFeedback();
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
      if (!canReplay) {
        player.replaceChildren();
        localStorage.setItem(watchedKey, 'yes');
        void showInitialFeedback();
      } else if (video) {
        player.replaceChildren();
        play.hidden = false;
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
    if (submit.disabled) return;
    const displayName = needsProfile ? profileName.value.trim() : null;
    if (needsProfile && !displayName) {
      profileName.setCustomValidity('Please enter your name.');
      profileName.reportValidity();
      return;
    }
    submit.disabled = true;
    try {
      const { error } = await client.rpc('submit_screening_initial_feedback', {
        p_premiere_id: current.id,
        p_rating: Number(byId('rating').value),
        p_thoughts: byId('thoughts').value.trim(),
        p_display_name: displayName,
      });
      if (error) throw error;
    } catch {
      status.textContent = 'Your feedback couldn’t be saved. Your answers are still here. Try again, or refresh if you already submitted.';
      return;
    } finally {
      submit.disabled = false;
    }
    canReplay = true;
    feedback.hidden = true;
    play.textContent = 'Replay premiere';
    play.hidden = false;
    status.textContent = 'Initial Thoughts saved. Replay is now available.';
    play.focus();
    if (!video) await showListeningForm(current.id, session.user.id);
  };
}

const { data: { session }, error } = await client.auth.getSession();
if (ticket !== null && !validTicket) {
  enter.hidden = true;
  status.textContent = 'This premiere ticket is invalid. Please check the link in your invitation.';
} else if (session) {
  enter.hidden = true;
  await openRoom(session);
} else if (callbackError || error) {
  enter.hidden = true;
  signIn.hidden = false;
  showCode.hidden = false;
  status.textContent = callbackError === 'otp_expired'
    ? 'This sign-in link is invalid or has expired. Request a fresh link below.'
    : 'Your sign-in link could not be opened. Request a fresh link below.';
  byId('email').focus();
} else if (validTicket) {
  showSignIn();
} else {
  enter.disabled = false;
}
