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
    vault.hidden = false;
    await loadLinks();
  }
}
