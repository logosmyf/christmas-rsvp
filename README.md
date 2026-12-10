# LOGOSMYF Christmas Party 2026

A single-page Christmas invitation hosted on GitHub Pages, with native HTML registration POSTs to Google Apps Script and a private Google Sheet. The site uses plain HTML, CSS and JavaScript.

## Preview

Serve the repository root with `python3 -m http.server 8000`. Open `http://localhost:8000/`. The invitation is readable without JavaScript. With motion enabled, scrolling opens the flap and lifts a short preview from the envelope. The full details sit below in normal page flow. The page attempts to play the supplied Jingle Bells MP3 on load. Guests can pause or start it using the record button, including when their browser blocks autoplay.

## Configure registration

The registration form uses the organiser-provided Apps Script endpoint in `index.html`. To set up a replacement deployment or a separate test environment, follow the steps below.

1. Open the intended private Google Sheet under the organiser account. Review the spreadsheet and Apps Script project time zones. Use **Asia/Kuala_Lumpur** for Malaysia event times. Sheet timestamps are stored as dates and displayed in the spreadsheet's configured time zone. Ask the organiser before changing an existing spreadsheet's time zone.
2. Open **Extensions → Apps Script**, copy [Code.gs](google-sheets/Code.gs), and run `setupRsvp` with the requested permissions. It creates or validates **Registrations 2026**, formats the headers and columns, and preserves the old **RSVPs** tab and existing rows.
3. Deploy a web app as the authorised organiser. Set **Execute as** to **Me** and **Who has access** to **Anyone** so participants can register without signing into Google. Keep the spreadsheet private. For an existing web app, update its deployment to a new script version. Editing the repository or saving a script file alone does not update a deployed web app.
4. Paste the authorised `https://script.google.com/macros/s/…/exec` URL into the registration form's `data-endpoint` in [index.html](index.html). Verify the return address in `WEBSITE_URL`.
5. Test first against a separate private test spreadsheet and deployment, including while signed out. Verify success, then check the actual sheet row. Test browser Back and resubmission with the same ID, and check that a public GET never returns responses.
6. After approval, verify **Settings → Pages** for the `logosmyf/christmas-rsvp` repository. Set it to deploy from the intended branch and root directory. The expected URL is https://logosmyf.github.io/christmas-rsvp/.

The site uses a native POST and the Apps Script confirmation page, so a network error cannot be interpreted as success. Guests can use browser Back to retry. The page keeps the attempt ID in browser history and relies on the browser to restore entered form values. The website does not save personal information in browser storage.

## Worksheet

**Registrations 2026** columns in order are Submitted at, Full Name, Contact Number, Food Name, Food Category, Wish 1, Wish 2, Wish 3, Additional Notes and Submission ID. The script writes the timestamp, treats phone numbers as text, maps category codes to Chinese labels, protects text from spreadsheet formulas, and deduplicates retries under a lock. The 12 December deadline is informational. Any future change to enforce it should update both the visible form state and the backend setting.

## Hourly spreadsheet backups

1. While signed in as the organiser who owns the private registration spreadsheet, create a standalone project at https://script.google.com/. Paste [Backup.gs](google-sheets/Backup.gs) into its script editor. A separate project keeps Drive permissions and the backup trigger independent of the public registration web app.
2. Set `RSVP_BACKUP_SOURCE_ID` to the part of the live spreadsheet URL between `/d/` and `/edit`.
3. Save the project, then run `setupHourlyRsvpBackup` once and authorise Google Drive access. It creates the first backup in **My Drive → Christmas RSVP Backups** and installs a trigger that runs approximately once an hour. No web app deployment is needed.
4. Open the first backup from Drive and check **Registrations 2026**, including the hidden **Submission ID** column. After the next hour, check **Executions** in the backup project for a successful time-driven run.

The script keeps the newest 48 hourly snapshots plus the newest snapshot from each of the last 14 Malaysia calendar days, counting the current day. A snapshot can satisfy both rules. Expired copies created by this script go to Drive Trash. Keep the backup folder private.

To recover from a problem, make a working copy of the chosen backup. If you need a new live spreadsheet, set up the registration Apps Script on that working copy, run `setupRsvp` and use the resulting web app deployment URL in the site. Update the backup project's source ID to cover the replacement spreadsheet.

## Open the 2026 gift exchange draw

Everyone uses `https://logosmyf.github.io/christmas-rsvp/draw/`. Deploy the updated [Code.gs](google-sheets/Code.gs) as a **new version of the existing registration web app**, keeping its `/exec` URL. If the deployment URL changes, update both forms. Review the final **Registrations 2026** roster in the private sheet and correct any incomplete phone numbers and confirmed duplicates before generating pairs.

When ready to close registration, run **`openGiftDraw`** from the organiser's script editor. It closes new website registrations and creates a private **Gift Exchange 2026** tab. At least two valid registrations are needed. Rerunning preserves the assignments, including draws created with the previous worksheet format.

Send the same draw URL to all participants. They enter the name and phone number they registered with. The name check ignores case, spaces and punctuation, and accepts either the Chinese name or the complete English name when the match is unambiguous. Malaysian phone numbers with `+60`, `60` and local leading zero are matched together. The verified participant sees the other names during the draw animation, then their assigned recipient and that person's wishes. Retrying returns the same recipient. **Revealed at** records the first successful reveal.

For a test, use a separate spreadsheet and deployment with dummy registrations, and point the draw form at that test endpoint. Verify the result on a phone, test an incorrect phone number, then repeat a valid draw. Keep the live draw tab private. Avoid deleting or renaming it because it holds the assignments and the registration closure state.
