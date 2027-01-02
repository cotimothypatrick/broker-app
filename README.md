# Broker Butler

A small personal web app for one real estate broker: listings, sending, people, follow-ups and notes. Everything is kept in the owner's own Google Drive.

- `docs/` is the app, served by GitHub Pages.
- `docs/places.js` knows Metro Manila villages, their short names, barangays and cities, and the streets of Addition Hills. Map data © OpenStreetMap contributors (ODbL), through Overture Maps.
- `docs/ocr/` reads the words in screenshots on the device itself. Nothing is uploaded for that.
- `docs/script/` is the Google Apps Script that does the saving. `docs/setup.html` walks through installing it.
- `docs/card.js` draws the Listing Card, tested by `test/card.test.js`.
- `skills/` holds the skill that Claude and Gemini use to turn a contract into a deal sheet, the fixed layout that `docs/deals.js` reads without AI. Change both together.
- `docs/deals.js` is the Transactions tab, tested by `test/deals.test.js`.
- `test/test.js` and `test/listing.test.js` run the app against a pretend Google (`test/fake.js`). It needs Playwright. `test/steps.test.js` goes through New Listing one step at a time. `test/sendto.test.js` checks who a listing was sent to. `test/visit.test.js` checks appointments and Google Calendar. `test/people.test.js` checks People and their tags. `test/read.test.js` reads made-up chat screenshots. `test/parse.test.js` checks how messy messages are read.

This repository is public. Never add listings, client details, photos, web app addresses or connection codes.
