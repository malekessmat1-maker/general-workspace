"""npm run clearance — build COPYRIGHT_REGISTER.csv and CLEARANCE_REPORT.md (Section 9).
With --gate (used by render:master) it exits non-zero while anything is unresolved, so no _CLEARED_MASTER can be rendered.
Status vocabulary (approval_status):
  CLEARED                  rights + permissions documented, nothing open
  RISK_ACCEPTED_BY_OWNER   owner chose to accept the risk (founder photos). NEVER counts as cleared.
  OPEN                     something is missing (rights holder unknown, proof not filed, licence unverified)
  TEMP_ONLY                placeholder that never ships (temp VO, stand-ins)
  NOT_IN_PROJECT           file intended but not on disk
"""
import csv, json, os, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIC = os.path.join(ROOT, 'production/licensing')
COLS = ['asset_filename', 'description', 'creator_or_rights_holder', 'source_url', 'license_type', 'license_doc_or_receipt', 'commercial_use', 'paid_ads',
        'attribution_required', 'geographic_restrictions', 'expiry_or_renewal', 'consent_obtained', 'proof_file', 'approval_status', 'notes']

OWNER_CONSENT = 'YES (owner-confirmed, Nov 2026)'


def rows():
    have = json.load(open(os.path.join(ROOT, 'src/data/assets.json')))['founders']
    proof_dir = os.path.join(LIC, 'documents')
    proofs = set(os.listdir(proof_dir)) if os.path.isdir(proof_dir) else set()
    def proof(prefix):
        hits = [p for p in proofs if p.lower().startswith(prefix.lower())]
        return ';'.join(hits)
    R = []
    P = lambda **k: R.append({c: k.get(c, '') for c in COLS})
    # ── personal archive ──
    personal = [
        ('IMG_4601.jpeg', 'Childhood photo with another child (Act 2)', 'Other child (a minor then) + guardian', 'consent_child'),
        ('IMG_2667.jpeg', 'Childhood, holding tennis certificates, with another child (Act 2)', 'Other child (a minor then) + guardian', 'consent_child'),
        ('IMG_4541.jpeg', 'Alone on clay court (Act 3)', '', ''),
        ('IMG_4532.jpeg', 'Forehand (Act 3)', '', ''),
        ('IMG_6423.jpeg', 'Treadmill (Act 4)', '', ''),
        ('411E0E2A-BA47-49A6-9896-C5FF7D6BE587.jpeg', 'Gym with two friends (Act 4)', 'Two friends', 'consent_gym'),
        ('present_mirror_redtie.jpg', 'Present-day mirror selfie, red tie (Act 5). Phone-case artwork blurred.', '', ''),
        ('present_blackshirt_2026-07-18.jpg', 'Present-day, black shirt, date stamp 18.07.2026 (Act 7 face reveal)', '', ''),
        ('partner_elevator.jpg', 'Malek + co-founder Yussuf Tamer in elevator (end card)', 'Yussuf Tamer', 'consent_yussuf'),
    ]
    for fn, desc, others, pf in personal:
        p = proof(pf) if pf else ''
        open_items = []
        open_items.append('confirm who pressed the shutter (photographer = copyright holder)')
        if others and not p:
            open_items.append(f'file consent proof for {others} in production/licensing/documents/')
        P(asset_filename=fn, description=desc, creator_or_rights_holder='TO CONFIRM: Malek Essmat or the person who took the photo', source_url='owner archive',
          license_type='Owner / permission', commercial_use='TO CONFIRM', paid_ads='TO CONFIRM', attribution_required='No', geographic_restrictions='None known',
          expiry_or_renewal='None', consent_obtained=OWNER_CONSENT if others else 'Self (Malek)', proof_file=p,
          approval_status='OPEN' if open_items else 'CLEARED', notes='; '.join(open_items))
    P(asset_filename='DSC_6327.jpeg', description='Receiving a plaque at the Supa Koto event (Act 5). Shows host + Supa Koto branding on stage.',
      creator_or_rights_holder='Event photographer (unknown) — copyright likely theirs, not Malek\'s', source_url='owner archive', license_type='TO OBTAIN: permission from event photographer',
      commercial_use='TO CONFIRM', paid_ads='TO CONFIRM', attribution_required='Possibly (photographer credit)', consent_obtained='YES — Supa Koto (owner-confirmed, Nov 2026)',
      proof_file=proof('consent_supakoto'), approval_status='OPEN', notes='Supa Koto consent covers the event & people; the photographer\'s copyright licence is still needed. Supa Koto logo visible on screen (trademark) — covered by their OK, file proof.')
    # ── founders (Device A2) ──
    founders = [
        ('jobs_1984', 'Steve Jobs, January 1984 (with Macintosh, cropped) — Act 1 garage card', 'Bernard Gotfryd / Library of Congress (Gotfryd collection)', 'https://commons.wikimedia.org/wiki/File:Steve_Jobs_and_Macintosh_computer,_January_1984,_by_Bernard_Gotfryd_-cropped.jpg', 'Public domain', 'No (credit given anyway)', 'Photo is 1984, card says 1976 — shown as "early era". Macintosh product visible in source: cropped out.'),
        ('gates_1977', 'Bill Gates, Albuquerque police photo, 13 Dec 1977 — Act 1 office card', 'Albuquerque Police Department', 'https://commons.wikimedia.org/wiki/File:Bill_Gates_mugshot.png', 'Public domain', 'No (credit given anyway)', 'Photo is a 1977 traffic-stop booking photo; consider tone. Card says 1975.'),
        ('zuckerberg_2005', 'Mark Zuckerberg, 23 Nov 2005 — Act 1 dorm card', 'Elaine Chan and Priscilla Chan', 'https://commons.wikimedia.org/wiki/File:MarkZuckerberg.jpg', 'CC BY 2.5', 'YES — credit Elaine Chan and Priscilla Chan, CC BY 2.5, link licence', 'Card says 2004.'),
        ('musk_2006', 'Elon Musk at Mars Society Conference, 3 Aug 2006 — Act 1 warehouse card', 'FlyingSinger (Flickr)', 'https://commons.wikimedia.org/wiki/File:Elon_Musk_at_MSC_2006.jpg', 'CC BY 2.0', 'YES — credit FlyingSinger, CC BY 2.0, link licence', 'Card says 2002. Crop out any logos.'),
    ]
    for key, desc, who, url, lic, attr, note in founders:
        on_disk = have.get(key)
        P(asset_filename=f'assets/founders/{key}.*', description=desc, creator_or_rights_holder=who, source_url=url, license_type=lic,
          license_doc_or_receipt='production/licensing/documents/commons_founders_raw.json', commercial_use='Copyright: yes. Personality/publicity rights: NOT cleared', paid_ads='NO — use _ADSAFE (showFounders=false)',
          attribution_required=attr, geographic_restrictions='Publicity/personality rights vary by country', expiry_or_renewal='None', consent_obtained='N/A (public figure; no endorsement implied)',
          approval_status='RISK_ACCEPTED_BY_OWNER' if on_disk else 'NOT_IN_PROJECT',
          notes=note + ('' if on_disk else ' File not downloaded: Wikimedia rate-limited this machine (HTTP 429). Download from source_url, save as assets/founders/' + key + ' .jpg/.png, run npm run photos.'))
    # ── website & product ──
    P(asset_filename='assets/website/*', description='Screen captures of power-studio.vercel.app (hero, services, BOOST, portal, work card)', creator_or_rights_holder='POWER (Malek Essmat & Yussuf Tamer)',
      source_url='https://power-studio.vercel.app', license_type='Own work', commercial_use='Yes', paid_ads='Yes', attribution_required='No', consent_obtained='N/A', approval_status='CLEARED', notes='Captured read-only. No prices or turnaround times shown in film.')
    P(asset_filename='public/site/el/ba_*.jpg', description='"Same moment. Three levels." before/after — interview footage edited by POWER (spec edit)', creator_or_rights_holder='Underlying interview: third party (original creator/channel). Edit: POWER',
      source_url='https://power-studio.vercel.app/#work', license_type='UNKNOWN for underlying footage (spec edit of a public interview)', commercial_use='NOT CLEARED', paid_ads='NO', attribution_required='Unknown',
      consent_obtained='No record', approval_status='OPEN', notes='Site itself labels these spec edits of public interviews, not client work. Replace with POWER\'s own footage or get the creator\'s written OK before public release.')
    P(asset_filename='public/site/el/svc_shortform.jpg', description='Short-form service card — shows thumbnails with third-party faces', creator_or_rights_holder='POWER UI; thumbnails third party', source_url='https://power-studio.vercel.app/#services',
      license_type='Own UI + unknown thumbnails', commercial_use='TO CONFIRM', paid_ads='TO CONFIRM', approval_status='OPEN', notes='Small third-party faces visible in phone mock-ups. Blur or swap before public release.')
    P(asset_filename='assets/personal/old-startups/era_*', description='Era AI (Malek\'s own project) pages, captured from a local copy of era-ai/ (original untouched)', creator_or_rights_holder='Malek Essmat (Era AI)',
      source_url='local: era-ai/', license_type='Own work', commercial_use='Yes', paid_ads='Yes', attribution_required='No', approval_status='CLEARED', notes='Style-lab page skipped (contains a third-party face). Confirm you are happy to show Era AI as an "unfinished project".')
    # ── original elements ──
    for fn, desc in [('src/components/PlaceRoom.tsx', 'Places 3D rooms (garage, office, dorm, warehouse) — original, generic objects, no logos'),
                     ('src/components/Hero3D.tsx + public/vfx/ball_*.jpg', 'Tennis ball (procedural texture) and glass-shatter → logo — original code'),
                     ('public/sfx/*.wav, public/music/*.wav', 'All SFX, sonic logo and music cues — synthesised from scratch in scripts/sfx.py (no samples, no AI)'),
                     ('src/scenes/Acts2to5.tsx (A4Keys, A4Notes)', 'Code-built keyboard + notebook stand-ins (no stock, no AI)')]:
        P(asset_filename=fn, description=desc, creator_or_rights_holder='Built for POWER in this project', license_type='Original work', commercial_use='Yes', paid_ads='Yes', attribution_required='No', consent_obtained='N/A', approval_status='CLEARED')
    P(asset_filename='POWER logo (mark path + wordmark)', description='POWER brand mark from the live site', creator_or_rights_holder='POWER', license_type='Own trademark', commercial_use='Yes', paid_ads='Yes', approval_status='CLEARED')
    for font, url in [('Geist Sans / Geist Mono', 'https://github.com/vercel/geist-font'), ('Instrument Serif', 'https://fonts.google.com/specimen/Instrument+Serif'), ('Courier Prime', 'https://fonts.google.com/specimen/Courier+Prime')]:
        P(asset_filename=f'font: {font}', description='Typeface (via @fontsource npm)', creator_or_rights_holder=font, source_url=url, license_type='SIL Open Font License 1.1', commercial_use='Yes', paid_ads='Yes', attribution_required='No (licence text kept with fonts)', approval_status='CLEARED')
    # ── placeholders ──
    P(asset_filename='production/voiceover/temp/*', description='TEMP narration (Piper TTS, voice en_US-ryan-high)', creator_or_rights_holder='Rhasspy Piper / ryan-high dataset', source_url='https://huggingface.co/rhasspy/piper-voices',
      license_type='Model voice data CC BY-NC-SA 4.0 — non-commercial', commercial_use='NO', paid_ads='NO', approval_status='TEMP_ONLY', notes='Timing only. Burn-in "TEMP VO". Must be replaced by Malek\'s real voice before any public version.')
    P(asset_filename='Places card facts', description='A GARAGE. LOS ALTOS. 1976 / AN OFFICE. ALBUQUERQUE. 1975 / A DORM ROOM. CAMBRIDGE. 2004 / A WAREHOUSE. EL SEGUNDO. 2002', creator_or_rights_holder='Facts (not copyrightable)',
      source_url='Los Altos Historical Commission designation of 2066 Crist Dr (Apple I assembled in garage 1976); Microsoft founded 4 Apr 1975, Albuquerque (Wikipedia: History of Microsoft); Harvard Crimson 2014-02-04 (Facebook launched from Kirkland House, Feb 2004); Wikipedia: SpaceX (incorporated 14 Mar 2002, first HQ a warehouse in El Segundo)',
      license_type='Fact check', commercial_use='Yes', paid_ads='Yes', approval_status='CLEARED', notes='Nuance: Microsoft first worked from a suite at the Sundowner motel, moving to an office later in 1975 — "AN OFFICE" is defensible; "A MOTEL ROOM" is the stricter alternative.')
    return R


def main():
    gate = '--gate' in sys.argv
    R = rows()
    os.makedirs(LIC, exist_ok=True)
    with open(os.path.join(LIC, 'COPYRIGHT_REGISTER.csv'), 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=COLS); w.writeheader(); w.writerows(R)
    unresolved = [r for r in R if r['approval_status'] in ('OPEN', 'NOT_IN_PROJECT')]
    risk = [r for r in R if r['approval_status'] == 'RISK_ACCEPTED_BY_OWNER']
    temp = [r for r in R if r['approval_status'] == 'TEMP_ONLY']
    vo = json.load(open(os.path.join(ROOT, 'src/data/vo-map.json')))
    foot = json.load(open(os.path.join(ROOT, 'src/data/footage.json')))
    standins = json.load(open(os.path.join(ROOT, 'production/asset-manifest/standins.json')))['shots']
    open_standins = [s for s in standins if s['shot'] not in foot]
    lines = [f"# Clearance Report — {datetime.date.today().isoformat()}", '',
             f"**Status: {'NOT CLEARED' if (unresolved or temp or open_standins or not vo['all_final']) else 'CLEAR for _CLEARED_MASTER'}.** "
             f"Nothing may be released publicly as cleared while any item below is open.", '',
             '| | count |', '|---|---|', f'| Unresolved (OPEN / NOT_IN_PROJECT) | {len(unresolved)} |', f'| Risk accepted by owner (founder photos — never "cleared") | {len(risk)} |',
             f'| Temp placeholders (must be replaced) | {len(temp)} |', f"| VO lines still TEMP | {sum(p['status'] == 'TEMP' for p in vo['parts'])} of {len(vo['parts'])} phrases |", f'| Stand-in shots not yet swapped | {len(open_standins)} of {len(standins)} |', '',
             '## Unresolved items']
    for r in unresolved:
        lines.append(f"- **{r['asset_filename']}** — {r['description']}. _{r['approval_status']}_: {r['notes'] or r['license_type']}")
    lines += ['', '## Risk accepted by owner (organic posting only — use `_ADSAFE` for paid ads)']
    for r in risk:
        lines.append(f"- {r['asset_filename']} — {r['license_type']}; attribution: {r['attribution_required']}")
    if not risk:
        lines.append('- (founder photos not yet in the project — see unresolved)')
    lines += ['', '## Placeholders that never ship']
    lines += [f"- {r['asset_filename']}: {r['notes']}" for r in temp]
    lines += [f"- Stand-in {s['shot']} ({s['beat']}): {s['standin']}" for s in open_standins]
    lines += ['', '## Trademarks visible on screen', '- POWER (own) · Supa Koto logo on stage in DSC_6327 (covered by Supa Koto OK — file proof) · Era AI (own) · No Apple/Microsoft/Facebook/SpaceX logos in the Places rooms (generic objects only).',
              '', '## Music & sound', '- All music, SFX and the sonic logo are original, synthesised in code (scripts/sfx.py). No library, no trending audio, no AI. Licence: owned outright — valid for sync, social, paid ads, worldwide, monetisation, forever.',
              '', '## Website fixes flagged (not changed — the live site was not touched)', '- Turnaround claims conflict: FAQ says edits take 5–72 hours; elsewhere the site says "First edit in 24 hours". The film shows neither.',
              '', 'Outputs: `_PREVIEW` (private, placeholders labelled) is allowed now. `_CLEARED_MASTER` is blocked by `npm run render:master` until this report shows zero open items.']
    open(os.path.join(LIC, 'CLEARANCE_REPORT.md'), 'w').write('\n'.join(lines) + '\n')
    print(f'register: {len(R)} rows · unresolved {len(unresolved)} · risk-accepted {len(risk)} · temp {len(temp)} · stand-ins open {len(open_standins)}')
    if gate and (unresolved or temp or open_standins or not vo['all_final']):
        print('CLEARANCE GATE: blocked — see production/licensing/CLEARANCE_REPORT.md'); sys.exit(1)


if __name__ == '__main__':
    main()
