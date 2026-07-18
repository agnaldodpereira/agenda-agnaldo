const SUPABASE_URL = 'https://fakrqbbtkpmapelavnns.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_j4p0Uz8c5ekYEmwT2uGbrQ_qm9NI11a';
const OUTBOX_KEY = 'adp-agenda-outbox-v1';

export function initClient() {
  return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

export function taskToRow(t, userId) {
  return {
    id: t.id, user_id: userId, title: t.title, cat: t.cat, done: !!t.done,
    note: t.note || '', time: t.time || '', repeat: t.repeat || 'none',
    priority: t.priority || 'media', done_dates: t.doneDates || [], remind: !!t.remind,
    date: t.date, updated_at: new Date().toISOString(), deleted_at: null,
  };
}

export function rowToTask(r) {
  return {
    id: r.id, title: r.title, cat: r.cat, done: r.done, note: r.note || '', time: r.time || '',
    repeat: r.repeat || 'none', priority: r.priority || 'media', doneDates: r.done_dates || [],
    remind: !!r.remind, date: r.date, attachments: [], subtasks: [],
  };
}

export function catToRow(c, userId) {
  return { id: c.id, user_id: userId, name: c.name, color: c.color, updated_at: new Date().toISOString(), deleted_at: null };
}

export function rowToCat(r) {
  return { id: r.id, name: r.name, color: r.color };
}

// One-time migration of whatever is in localStorage into the user's Supabase account.
// Only runs if the account has no rows yet, so it never overwrites data already synced.
export async function migrateIfNeeded(sb, userId, localTasks, localCategories) {
  const flagKey = 'adp-agenda-migrated-' + userId;
  if (localStorage.getItem(flagKey)) return;
  const { data: existing } = await sb.from('tasks').select('id').eq('user_id', userId).limit(1);
  if (!existing || existing.length === 0) {
    if (localCategories && localCategories.length) {
      await sb.from('categories').upsert(localCategories.map(c => catToRow(c, userId)));
    }
    if (localTasks && localTasks.length) {
      await sb.from('tasks').upsert(localTasks.map(t => taskToRow(t, userId)));
    }
  }
  localStorage.setItem(flagKey, '1');
}

export async function fetchAll(sb, userId) {
  const [{ data: taskRows }, { data: catRows }] = await Promise.all([
    sb.from('tasks').select('*').eq('user_id', userId).is('deleted_at', null),
    sb.from('categories').select('*').eq('user_id', userId).is('deleted_at', null),
  ]);
  return {
    tasks: (taskRows || []).map(rowToTask),
    categories: (catRows || []).map(rowToCat),
  };
}

function readOutbox() { try { return JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]'); } catch (e) { return []; } }
function writeOutbox(q) { try { localStorage.setItem(OUTBOX_KEY, JSON.stringify(q)); } catch (e) {} }

export async function syncTasks(sb, userId, tasksNow, removedIds) {
  const rows = tasksNow.map(t => taskToRow(t, userId));
  const deletedRows = removedIds.map(id => ({ id, user_id: userId, deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() }));
  try {
    if (rows.length) { const { error } = await sb.from('tasks').upsert(rows); if (error) throw error; }
    if (deletedRows.length) { const { error } = await sb.from('tasks').upsert(deletedRows); if (error) throw error; }
  } catch (e) {
    const q = readOutbox();
    q.push({ type: 'tasks', rows, deletedRows });
    writeOutbox(q);
  }
}

export async function syncCategories(sb, userId, categoriesNow) {
  const rows = categoriesNow.map(c => catToRow(c, userId));
  try {
    const { error } = await sb.from('categories').upsert(rows);
    if (error) throw error;
  } catch (e) {
    const q = readOutbox();
    q.push({ type: 'categories', rows });
    writeOutbox(q);
  }
}

export async function flushOutbox(sb) {
  const q = readOutbox();
  if (!q.length) return;
  const remaining = [];
  for (const item of q) {
    try {
      if (item.type === 'tasks') {
        if (item.rows.length) { const { error } = await sb.from('tasks').upsert(item.rows); if (error) throw error; }
        if (item.deletedRows && item.deletedRows.length) { const { error } = await sb.from('tasks').upsert(item.deletedRows); if (error) throw error; }
      } else if (item.type === 'categories') {
        const { error } = await sb.from('categories').upsert(item.rows);
        if (error) throw error;
      }
    } catch (e) { remaining.push(item); }
  }
  writeOutbox(remaining);
}

export function subscribeRealtime(sb, userId, onTaskChange, onCategoryChange) {
  return sb.channel('agenda-' + userId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter: `user_id=eq.${userId}` }, onTaskChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'categories', filter: `user_id=eq.${userId}` }, onCategoryChange)
    .subscribe();
}
