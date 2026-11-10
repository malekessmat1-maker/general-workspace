# v2 "THE CLASS THEY NEVER TAUGHT": final script

Total 70.87 s. EP = episode 1, INTRO = intro video; source times mm:ss.ss.

| trailer | source | speaker | line / card | picture |
|---|---|---|---|---|
| 00.55-02.55 | designed | - | *University taught us how to build.* | chalk line on black over slot (a) hall |
| 02.55-04.10 | designed | - | *Nobody taught us this.* | chalk line on black over slot (a) hall |
| 04.10-06.21 | EP 37:02.45-37:04.56 | Anna Grigorovich | A business equals risk. Always. | footage, sync (smash cut, 2.39:1) |
| 06.90-16.14 | INTRO 00:01.26-00:10.50 | Jana Kamel | I study computer engineering. I spend so much time learning how to build things, but rarely anybody ever teaches us how to turn those things into a business. | footage, sync, framed card on the course-catalogue page (designed) + slot (c) laptop inset |
| 16.33-17.91 | INTRO 00:43.52-00:45.10 | Jana Kamel | I have so many questions, | footage, sync, polaroid on the exam paper (designed, on slot (d) desk) |
| 18.57-19.32 | designed | - | *THIS SEMESTER* | trailer card on a drum hit |
| 19.33-20.08 | designed | - | *NO TEXTBOOKS* | trailer card on a drum hit |
| 20.07-20.82 | designed | - | *NO THEORY* | trailer card on a drum hit |
| 20.87-22.85 | INTRO 00:47.94-00:49.92 | Jana Kamel | why not ask someone who's done it before? | footage, sync, card on oxblood |
| 23.07-24.32 | designed | - | *JUST THE PEOPLE WHO DID IT* | trailer card on a drum hit |
| 24.33-25.33 | designed | - | *LESSON 01 - The idea is not enough* | chalkboard lesson card over slot (b) chalk |
| 25.33-31.13 | EP 12:21.13-12:26.93 | Anna Grigorovich | Knowing how the business operates is more important than having the idea or having a product. | footage, sync |
| 31.57-32.32 | designed | - | *LESSON 02 - Money* | chalkboard lesson card over slot (b) chalk |
| 32.33-35.17 | EP 15:44.90-15:47.74 | Anna Grigorovich | Bootstrap as much as possible, as long as possible. | footage, sync (16:9: our slate "Bootstrap" card covers the episode's own card) |
| 35.57-36.32 | designed | - | *LESSON 03 - What investors really look at* | chalkboard lesson card over slot (b) chalk |
| 36.33-39.75 | EP 19:22.18-19:25.60 | Anna Grigorovich | What they're actually looking at is the person. | footage, sync |
| 40.33-41.33 | designed | - | *LESSON 04 - Rejection* | chalkboard lesson card over slot (b) chalk |
| 41.77-44.81 | EP 30:03.96-30:07.00 | Anna Grigorovich | He said that I will never find a job here. | footage, sync, no music |
| 45.57-49.09 | EP 30:23.34-30:26.86 | Anna Grigorovich | And it reached me very, very deeply in my heart. | footage, sync, no music |
| 50.33-52.81 | EP 30:28.96-30:31.44 | Anna Grigorovich | I never gave up. | footage, sync, green glow removed per frame |
| 53.03-60.03 | INTRO 00:36.22-00:43.22 | Jana Kamel | Not just the success stories, no. The first steps, the failures, the rejections, the money, and everything in between. | voice over a montage of muted interview flashes + slot (e) street, big word cards (designed) |
| 60.97-62.63 | INTRO 00:25.80-00:27.46 | Jana Kamel | Welcome to Behind the Business. | voice over the title reveal (designed: logo on oxblood) |
| 63.43-64.13 | designed | - | *LESSON 05 - Start* | chalkboard lesson card over slot (b) chalk |
| 64.13-65.65 | EP 37:32.52-37:34.04 | Anna Grigorovich | You just need to start. That's it. | footage, sync (the button) |
| 66.13-68.09 | INTRO 00:23.46-00:25.42 | Jana Kamel | From a student, for students. | footage, sync then held frame, on the end card (designed) |
| 67.95-70.87 | designed | - | *CLASS IS IN SESSION. / Subscribe* | end card, cursor clicks the button |

Micro-flashes (3-5 frames, muted, between lessons and on the title cards) and montage cuts come from: EP 17:24.70 (guest), EP 25:19.60 (guest), EP 34:24.90 (host), EP 24:24.00 (guest), EP 16:37.60 (host), EP 30:25.00 (guest), EP 26:24.60 (host), EP 19:23.60 (guest).

## Generated-footage slots (set a clip path in src/v2/edit2.py SLOTS, then `rm /dev/shm/btb/m2/done && bash render2.sh all`)

| slot | brief | where it plays (fixed window) | designed fallback now rendering |
|---|---|---|---|
| hall | empty lecture hall at dusk, slow dolly | 00.00-04.10, full frame, darkened behind the two opening lines | graphic dusk lecture hall (SVG) |
| chalk | chalk writing on a green board, macro | background of the five lesson cards (0.7-1.0 s each, darkened) | generated slate chalkboard texture |
| laptop | student's hands on a laptop at night, code on screen | 2.6 s inset window on Jana's card from "learning how to build things" | designed code-editor window |
| exam | exam paper on a wooden desk, top-down, pen rolling | 16.23-18.57, the desk under our exam paper | generated wood desk texture |
| street | German city street, golden hour, shallow focus | two 0.5 s cuts of the closing montage | plain oxblood card with a ring |

## Exam questions (source)

- Q1. Where do you find your first customer? (INTRO 00:11)
- Q2. How do you find someone willing to invest in your idea? (INTRO 00:13)
- Q3. Do you keep going when things aren't working? (INTRO 00:16)
- Q4. When are we really ready to build something of our own? (EP 00:39)
- Q5. How did you finance everything? (EP 16:37)
- Q6. What are investors looking for? (EP 18:54)
- Q7. What separates a startup that survives from one that fails? (EP 23:05)
- Q8. Should we wait until it's not risky? (EP 36:57)

## Names on screen
- "Jana Kamel" (exam paper name, lower third "JANA KAMEL / Student · Computer Engineering": name from the intro lower third; "Student / Computer Engineering" from the intro's own label "STUDENT / Computer Engineering").
- Wordmark "Behind the Business / with Jana Kamel": cut from the intro end card. No guest name appears on screen in v2.
