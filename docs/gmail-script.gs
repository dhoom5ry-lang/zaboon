// الصقه في script.google.com ثم Deploy > New deployment > Web app (Execute as: Me، Who has access: Anyone)
const KEY = 'ضع-هنا-قيمة-GMAIL_SCRIPT_KEY';

function doPost(e) {
  let r = { ok: true };
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.key !== KEY) throw new Error('wrong key');
    MailApp.sendEmail({ to: d.to, subject: d.subject, body: d.text, htmlBody: d.html, name: 'زَبون' });
  } catch (x) { r = { ok: false, error: String(x) }; }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}
