// Broker app: saves into your own Google Drive, and puts your appointments in a calendar named Broker.
// It can only see files, folders and calendars that it made itself.
// Version 3

const FOLDER = 'application/vnd.google-apps.folder';

// The setup page fills this in. Keep it private.
const KEY = 'PASTE-KEY';

// Run this once after you paste the code, so Google can ask for your permission.
function connectCalendar() { calendar_(); }

function doGet() { return ContentService.createTextOutput('Broker app is running.'); }

function doPost(e) {
  let out;
  try {
    const q = JSON.parse(e.postData.contents);
    if (KEY.length < 40 || q.key !== KEY) throw new Error('Wrong connection code');
    if (q.action === 'hello') out = {};
    // A pass that lasts up to an hour, so the app can talk to Drive directly, which is much faster.
    // It only reaches files and calendars this app made, the same as this script.
    else if (q.action === 'token') out = { token: ScriptApp.getOAuthToken(), calendar: true };
    else if (q.action === 'event') out = event_(q);
    else if (q.action === 'photo') out = photo_(q);
    else if (q.action === 'recent') out = { folders: recent_() };
    else throw new Error('Unknown request');
    out.ok = true;
  } catch (err) {
    out = { ok: false, error: String(err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function id_(v) {
  if (!/^[0-9a-f-]{36}$/.test(String(v))) throw new Error('Bad id');
  return v;
}

function find_(name, value, fields) {
  const r = Drive.Files.list({ q: "trashed = false and appProperties has { key='" + name + "' and value='" + value + "' }", fields: 'files(' + fields + ')', pageSize: 1 });
  return r.files && r.files[0];
}

// Finds the folder marked with this value, or makes it. The lock stops doubles.
function folder_(mark, title, parent) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const f = find_('folder', mark, 'id');
    if (f) return f.id;
    return Drive.Files.create({ name: title, mimeType: FOLDER, parents: parent ? [parent] : undefined, appProperties: { folder: mark, kind: parent ? 'batch' : 'root' } }, null, { fields: 'id' }).id;
  } finally { lock.releaseLock(); }
}

function root_() { return folder_('root', 'Broker app photos', null); }

function photo_(q) {
  id_(q.id); id_(q.batch);
  if (!/^image\//.test(q.type)) throw new Error('Not a picture');
  const title = String(q.title || '').slice(0, 120) || Utilities.formatDate(new Date(), 'Asia/Manila', "yyyy-MM-dd h.mm a");
  const folder = q.folder || folder_(q.batch, title, root_());
  // A photo sent twice, after a lost connection, is saved once.
  const old = find_('photo', q.id, 'id,size');
  const f = old || Drive.Files.create(
    { name: String(q.name || 'photo.jpg').slice(0, 200), parents: [folder], appProperties: { photo: q.id } },
    Utilities.newBlob(Utilities.base64Decode(q.data), q.type, q.name || 'photo.jpg'),
    { fields: 'id,size' });
  return { id: f.id, size: f.size, folder: folder };
}

function recent_() {
  const r = Drive.Files.list({ q: "trashed = false and appProperties has { key='kind' and value='batch' }", orderBy: 'createdTime desc', pageSize: 5, fields: 'files(id,name)' });
  return (r.files || []).map(function (f) {
    const n = Drive.Files.list({ q: "trashed = false and '" + f.id + "' in parents", pageSize: 1000, fields: 'files(id)' });
    return { id: f.id, name: f.name, count: (n.files || []).length };
  });
}

// The Broker calendar, made once. If it was deleted, a new one is made.
function calendar_(again) {
  const saved = PropertiesService.getScriptProperties(), id = saved.getProperty('calendar');
  if (id && !again) return id;
  const made = Calendar.Calendars.insert({ summary: 'Broker', timeZone: 'Asia/Manila' }).id;
  saved.setProperty('calendar', made);
  return made;
}

function missing_(err) { return /not found|has been deleted|\b404\b|\b410\b/i.test(String(err && err.message || err)); }

// Adds, changes or removes one appointment. Its event id comes from the appointment, so a retry never makes a second event.
function event_(q) {
  const id = 'b' + id_(q.id).replace(/-/g, ''), lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (q.remove) {
      const cal = PropertiesService.getScriptProperties().getProperty('calendar');
      if (cal) try { Calendar.Events.remove(cal, id); } catch (err) { if (!missing_(err)) throw err; }
      return {};
    }
    if (!/^\d{4}-\d\d-\d\d$/.test(q.date) || !/^(\d\d:\d\d)?$/.test(q.time || '')) throw new Error('Bad date');
    const start = new Date(q.date + 'T' + (q.time || '00:00') + ':00+08:00'), end = new Date(start.getTime() + (q.time ? 1 : 24) * 3600000);
    const at = function (d) { return q.time ? { dateTime: d.toISOString(), timeZone: 'Asia/Manila' } : { date: Utilities.formatDate(d, 'Asia/Manila', 'yyyy-MM-dd') }; };
    const body = { id: id, status: 'confirmed', summary: String(q.title || 'Appointment').slice(0, 300), location: String(q.place || '').slice(0, 500), description: String(q.notes || '').slice(0, 2000), start: at(start), end: at(end),
      // One hour before, or 9 in the morning the day before when there is no time.
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: q.time ? 60 : 900 }] } };
    try { Calendar.Events.update(body, calendar_(), id); return {}; } catch (err) { if (!missing_(err)) throw err; }
    try { Calendar.Events.insert(body, calendar_()); } catch (err) { if (!missing_(err)) throw err; Calendar.Events.insert(body, calendar_(true)); }
    return {};
  } finally { lock.releaseLock(); }
}
