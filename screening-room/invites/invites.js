import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const client = createClient(
  'https://fhugcetgcomvdxwubpbr.supabase.co',
  'sb_publishable_cTTJrHCH3lvRlygzckkclQ_O5Pe2yQb',
);
const url = 'https://woodardfamilystudios.com/screening-room/invites/';
const byId = (id) => document.getElementById(id);
const status = byId('status');
const signIn = byId('sign-in');
const vault = byId('vault');
const list = byId('links');
const addLink = byId('add-link');
const feedbackPanel = byId('feedback-panel');
const showInvites = byId('show-invites');
const showFeedback = byId('show-feedback');
const premiereChoice = byId('premiere-choice');
const feedbackStatus = byId('feedback-status');
const exportPerformance = byId('export-performance');
const responses = byId('responses');
const ratingLabels = {
  enjoyment: 'Enjoyment', memorable: 'Memorability', listen_again: 'Listen again',
  vocal_clarity: 'Vocal clarity', recommend: 'Recommend', playlist: 'Add to playlist',
};
const noteLabels = {
  feeling: 'How it made them feel', favorite_moment: 'Most memorable moment',
  attention: 'Where attention dropped', suggested_change: 'Suggested change',
};
let premieres = [];

function average(values) {
  const scores = values.filter((value) => Number.isInteger(value) && value >= 1 && value <= 10);
  return scores.length ? (scores.reduce((sum, value) => sum + value, 0) / scores.length).toFixed(2) : '';
}

function showResponses() {
  const premiere = premieres.find(({ id }) => id === premiereChoice.value);
  responses.replaceChildren();
  if (!premiere) return;

  const summary = document.createElement('p');
  const initialAverage = average(premiere.responses.map((response) => response.initial_rating));
  const fullCount = premiere.responses.filter((response) => response.listening_at).length;
  const totals = [`${premiere.responses.length} initial responses`];
  if (premiere.kind === 'audio') totals.push(`${fullCount} full listening responses`);
  if (initialAverage) totals.push(`Average initial rating ${initialAverage}/10`);
  summary.textContent = totals.join(' · ');
  responses.append(summary);

  for (const response of premiere.responses) {
    const details = document.createElement('details');
    const title = document.createElement('summary');
    title.textContent = `${response.listener} · ${response.initial_rating}/10`;
    const initial = document.createElement('h3');
    initial.textContent = 'Initial Thoughts';
    const thoughts = document.createElement('p');
    thoughts.textContent = response.initial_thoughts;
    details.append(title, initial, thoughts);
    if (premiere.kind === 'audio') {
      const listening = document.createElement('h3');
      listening.textContent = 'Full Listening Feedback';
      details.append(listening);
      if (response.answers) {
        const answers = document.createElement('dl');
        for (const [key, label] of Object.entries({ ...ratingLabels, ...noteLabels })) {
          if (response.answers[key] == null) continue;
          const question = document.createElement('dt');
          const answer = document.createElement('dd');
          question.textContent = label;
          answer.textContent = String(response.answers[key]);
          answers.append(question, answer);
        }
        details.append(answers);
      } else {
        const pending = document.createElement('p');
        pending.textContent = 'Awaiting full listening feedback.';
        details.append(pending);
      }
    }
    responses.append(details);
  }
}

async function loadFeedback() {
  feedbackStatus.textContent = 'Loading premiere feedback…';
  premiereChoice.disabled = true;
  exportPerformance.disabled = true;
  responses.replaceChildren();
  const { data, error } = await client.rpc('screening_owner_feedback');
  if (error) {
    feedbackStatus.textContent = 'Could not load feedback. If setup is complete, try opening Feedback again.';
    return;
  }
  premieres = data;
  const previous = premiereChoice.value;
  premiereChoice.replaceChildren(...premieres.map((premiere) => new Option(
    `${premiere.title} · ${premiere.kind} · ${premiere.is_open ? 'Open' : 'Closed'}`, premiere.id,
  )));
  if (premieres.some(({ id }) => id === previous)) premiereChoice.value = previous;
  premiereChoice.disabled = !premieres.length;
  exportPerformance.disabled = !premieres.length;
  feedbackStatus.textContent = premieres.length ? '' : 'No premieres to review yet.';
  showResponses();
}

function showPanel(feedbackSelected) {
  vault.hidden = feedbackSelected;
  feedbackPanel.hidden = !feedbackSelected;
  showInvites.setAttribute('aria-pressed', String(!feedbackSelected));
  showFeedback.setAttribute('aria-pressed', String(feedbackSelected));
  if (feedbackSelected) return loadFeedback();
}

showInvites.onclick = () => showPanel(false);
showFeedback.onclick = () => showPanel(true);
premiereChoice.onchange = showResponses;

exportPerformance.onclick = () => {
  const columns = ['Premiere ID', 'Premiere', 'Media type', 'Status', 'Initial responses',
    'Full listening responses', 'Average initial rating (1–10)',
    ...Object.values(ratingLabels).map((label) => `Average ${label.toLowerCase()} (1–10)`),
  ];
  const rows = premieres.map(({ id, title, kind, is_open, responses: entries }) => [
    id, title, kind, is_open ? 'Open' : 'Closed', entries.length,
    kind === 'audio' ? entries.filter((entry) => entry.listening_at).length : '',
    average(entries.map((entry) => entry.initial_rating)),
    ...Object.keys(ratingLabels).map((key) => average(entries.map((entry) => entry.answers?.[key]))),
  ]);
  const encodeCell = (cell) => {
    const value = String(cell);
    const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const csv = [columns, ...rows].map((row) => row.map(encodeCell).join(',')).join('\r\n');
  const download = document.createElement('a');
  const objectUrl = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  download.href = objectUrl;
  download.download = 'wfs-premiere-performance.csv';
  download.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
};

signIn.onsubmit = async (event) => {
  event.preventDefault();
  const send = signIn.querySelector('button');
  if (send.disabled) return;
  send.disabled = true;
  const { error } = await client.auth.signInWithOtp({
    email: byId('email').value.trim(),
    options: { shouldCreateUser: false, emailRedirectTo: url },
  });
  status.textContent = error ? 'Could not send a sign-in link. Check your email address or try again later.' : 'Check your email for a new sign-in link.';
  if (error) send.disabled = false;
  else setTimeout(() => { send.disabled = false; }, 60000);
};

async function loadLinks() {
  const { data, error } = await client.from('screening_invite_links')
    .select('id, label, url').order('created_at', { ascending: false });
  if (error) {
    status.textContent = 'Could not load saved links.';
    return;
  }
  list.replaceChildren();
  for (const link of data) {
    const item = document.createElement('li');
    const label = document.createElement('strong');
    label.textContent = link.label;
    const copy = document.createElement('button');
    copy.textContent = 'Copy link';
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(link.url);
        status.textContent = 'Invite link copied.';
      } catch {
        status.textContent = 'Clipboard access failed. Try opening the page directly in your browser.';
      }
    };
    const remove = document.createElement('button');
    remove.textContent = 'Remove';
    remove.onclick = async () => {
      if (!window.confirm(`Remove the saved link for ${link.label}? The original invite remains usable until it expires or is revoked.`)) return;
      remove.disabled = true;
      const { error: removeError } = await client.from('screening_invite_links').delete().eq('id', link.id);
      if (removeError) {
        remove.disabled = false;
        status.textContent = 'Could not remove the link.';
        return;
      }
      item.remove();
      status.textContent = 'Saved link removed.';
    };
    item.append(label, copy, remove);
    list.append(item);
  }
  status.textContent = data.length ? '' : 'No invite links saved yet.';
}

addLink.onsubmit = async (event) => {
  event.preventDefault();
  const save = addLink.querySelector('button');
  if (save.disabled) return;
  const label = byId('label').value.trim();
  const inviteUrl = byId('url').value.trim();
  if (!label || !inviteUrl.startsWith('https://')) {
    status.textContent = 'Enter a label and an HTTPS invite link.';
    return;
  }
  save.disabled = true;
  const { error } = await client.from('screening_invite_links').insert({ label, url: inviteUrl });
  save.disabled = false;
  if (error) status.textContent = 'Could not save the link. Your entry is still here.';
  else {
    addLink.reset();
    await loadLinks();
  }
};

byId('sign-out').onclick = async () => {
  const { error } = await client.auth.signOut();
  if (error) status.textContent = 'Could not sign out. Please try again.';
  else location.replace(url);
};

const { data: { session } } = await client.auth.getSession();
if (!session) {
  status.textContent = 'Sign in with your studio owner account.';
  signIn.hidden = false;
} else {
  byId('sign-out').hidden = false;
  const { data: owner, error } = await client.rpc('is_screening_invite_owner');
  if (error) status.textContent = 'The invite link page is unavailable.';
  else if (!owner) status.textContent = 'This account does not have access to the invite links.';
  else {
    byId('owner-nav').hidden = false;
    vault.hidden = false;
    await loadLinks();
  }
}
