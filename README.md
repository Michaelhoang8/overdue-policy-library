# The Overdue Policy Library

**Every company has a folder of policies nobody's opened in years. This one shows you which, and remembers who's actually read them.**

### [▶ Browse the shelf](https://michaelhoang8.github.io/overdue-policy-library/)

![Books on a shelf fade when you switch from "last edited" to "last really changed". One opens to show a date slip and what each revision changed](docs/demo.gif)

These are 152 real security policies, with all 1,121 revisions. The books fade in the sun the longer it's been since they really changed. Thick ones are long. Tall ones get revised a lot.

## The date on the file is lying

On 11 December 2024, **149 policies were updated in one day**. Busy day! Except all of those edits were to the "contact us" box. Not one policy said anything new.

So on paper, the typical policy is about 2 years old. Look at when the words last changed and it's nearly **5**.

That matters, because "please re-read all 149 updated policies" is how you teach people to click *I've read this* without reading.

## So it does this instead

- **Only bugs you when something changed.** New contact email? Nobody has to do anything.
- **Shows you just the new bits.** "1,163 words to read instead of 1,870."
- **Puts it on the record.** Who read which version, and when.

My favourite "update" in the whole set: July 2025, one policy, one word. *Annural* became *Annual*.

## The real thing runs in SharePoint

![The bookshelf as the home page of a SharePoint site](docs/shots/shelf-sharepoint.jpg)

Every book is a live Word file with its real version history, dates included. The shelf reads them straight out of the document library.

![A policy showing only what changed since you last read it](docs/shots/what-changed.jpg)

It's pinned in Teams too, so nobody has to go looking for it.

![The same bookshelf as a tab in a Teams channel](docs/shots/teams-tab.jpg)

<details>
<summary><b>How it's built</b></summary>

| Piece | What it does | Where |
|---|---|---|
| SharePoint web part (SPFx 1.24, TypeScript) | The shelf, as a full page on a SharePoint site | [`spfx/src/webparts`](spfx/src/webparts/policyShelf) |
| The bookshelf | Drawing, comparing and signing. Shared by SharePoint and the demo page | [`spfx/src/shelf`](spfx/src/shelf) |
| Word reader and writer | Makes each policy a proper `.docx`, and reads any old version back to compare it | [`docx.ts`](spfx/src/shelf/docx.ts) |
| Document library | 152 files, 1,121 versions, 9 columns, views for "by shelf" and "past its yearly review" | [`deploy/seed.ts`](deploy/seed.ts) |
| Sign-off list | Everyone can see it. You can only change your own | [`deploy/seed.ts`](deploy/seed.ts) |
| History (Python) | Turns years of Git commits into revisions, and works out which ones say something new | [`data/history.py`](data/history.py) |

The web part loads nothing from outside SharePoint and asks for no extra permissions.

</details>

<details>
<summary><b>Install it on your own SharePoint</b></summary>

1. Upload [`release/overdue-policy-library.sppkg`](release) to your app catalog and turn it on.
2. `npm install && npm run seed`, open your site signed in, and load `deploy/seed.js` in the browser console. Then run `PolicySeed.build("https://you.sharepoint.com/sites/your-site", policies, console.log)`, where `policies` is the contents of `site/policies.json`. It makes the library and the sign-off list, loads every version, and can pick up where it left off.
3. Add **Policy shelf** to a page. For Teams, add a **SharePoint** tab to a channel and pick that page.

To run the demo page: `npm install && npm run build`, then serve `site/dist`. To rebuild the data, follow the top of `data/history.py`.

</details>

<details>
<summary><b>What to take with a pinch of salt</b></summary>

- **"Hasn't changed" isn't "nobody checked".** Someone may have read a policy and decided it was still fine. Only three of them promise an annual review in writing, so a year is my yardstick, not a rule they broke.
- **This is the public copy.** An internal one could be newer.
- **"Something new" means the wording changed,** ignoring punctuation and contact details. A fixed typo still counts.
- **When you edit a policy in SharePoint,** you tick whether it says something new. It doesn't work that out for you yet.
- **The Teams tab in the picture** is the SharePoint page pinned to a channel. The package also carries its own Teams app, but Teams hasn't accepted it from my brand-new account yet.
- I tested sign-offs with one account, because that's how many I have.

</details>

**The policies** are published by the UK Ministry of Justice under the MIT licence (Crown copyright) in [ministryofjustice/security-guidance](https://github.com/ministryofjustice/security-guidance). Not connected to or endorsed by them, and not official guidance. Font: Barlow Condensed and Literata, SIL Open Font License.
