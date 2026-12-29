// Broker app: saves photos into your own Google Drive.
// It can only see files and folders that it made itself.

const FOLDER = 'application/vnd.google-apps.folder';

// 1. Run this once, before you deploy, and allow access.
function setup() {
  key_();
  root_();
  console.log('Ready. Now choose Deploy, then New deployment.');
}

// 2. After you deploy, paste the web app address between the quotes and run this.
function showCode() {
  const address = 'PASTE THE WEB APP ADDRESS HERE';
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(address)) throw new Error('Paste the web app address first. It ends with /exec');
  console.log(Utilities.base64Encode(JSON.stringify({ url: address, key: key_() })));
}

function key_() {
  const p = PropertiesService.getScriptProperties();
  let k = p.getProperty('key');
  if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('key', k); }
  return k;
}

function doGet() { return ContentService.createTextOutput('Broker app is running.'); }

function doPost(e) {
  let out;
  try {
    const q = JSON.parse(e.postData.contents);
    if (q.key !== key_()) throw new Error('Wrong connection code');
    if (q.action === 'hello') out = {};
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
