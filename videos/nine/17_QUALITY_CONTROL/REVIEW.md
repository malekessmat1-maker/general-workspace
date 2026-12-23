# Quality review
Scores are out of 100 with the weights in the brief: originality 20, emotion or entertainment 20, picture 15, story 15, brand 10, sound and voice 10, technical 10. The target is 90.

**How to read them.** One reviewer (the maker) took five seats: someone scrolling, an owner of the car, the brand's own manager, an editor, and an Egyptian viewer listening for false notes. Nobody else has scored these films. The sound column is capped at 7: levels, clipping and spoken words were measured and transcribed, but no human has listened. The Arabic has not been checked by a native speaker other than the client.

## Problems this review found, and what was done
| Film | Problem | Seat that caught it | Action |
|---|---|---|---|
| Fabrika | The peeling film could be read as *repairing* a scratch. That would be a false claim | Brand manager | New typed line: الخدش في الفيلم بس. The scratch now leaves with the sheet |
| The people you love | The tea was amber in a tumbler: it looked like whisky, just before a scene about Umrah | Egyptian viewer | Red-brown koshary tea, visible steam |
| The people you love | Encoder spike to +4.7 dBFS at 5.7 s | Editor | New encoder settings, used for every film from now on |
| Sound | First second nearly black. A scroller is gone | Scroller | Line and question on the first frame: ٣ الفجر. إنت صاحي ليه؟ |
| Find it | A technician's face and a yellow seat cover behind the glass: false clues, and a person who was never asked | Owner, brand manager | Glass darkened |
| The distance | Falling shot had a carmaker's badge, a visible seam and a stone the size of a dot | Editor | Rebuilt on the real photograph |
| The distance | In the 3 cm shot the stone appeared twice for a few frames, a side effect of making in-between frames | Editor | The stone and its reflection now move as one object over a clean plate |
| The people you love, wide | Cropping the tall film to 16:9 cut the suitcase and the board in half | Editor | Rebuilt as a case file: photo on the left, the report typing itself on the right |
| Find it | The narrator sat 3.6 dB *under* the music and effects. The first version sent had this fault | Editor, with separate tracks | Every take is now brought to one loudness. The voice is 10.3 dB above everything else |
| The people you love, Hidden, He asks about the car | Voice only 3 to 6 dB above the rest | Editor | Takes brought to one loudness, then measured again (next line) |
| He asks, The people you love, It wasn't dirt | A second measurement to the broadcast standard gave 6.8, 6.5 and 5.8 LU, under rule 6, and lower than an earlier draft of this table claimed | Editor | Music and effects now step back while somebody speaks. Measured from the separate tracks: He asks 8.2, Hidden 8.1, People 8.2, Dirt 7.9, Find it 10.3 LU |
| The distance | The lorry wheel turned the wrong way, the stone was a speck, and the first frame was black | Editor | Opening rebuilt: tread rolls up as it does behind a lorry pulling away, the stone is wedged between the twin tyres, the line is on frame one |
| The distance | A function name used twice stopped three scenes from exporting. Only the opening had been tested | Editor | Renamed. Every scene of a film is now tested before an export starts |
| The distance | In the cross-section the stone smeared between rendered frames | Editor | Stone lifted off its background and moved as one solid object |
| The Samurai's car | Solid black windows, lamps like white cards, showroom paint: it looked like a 3D model | Client, twice | See-through glass with the cabin behind it, fluted lamp glass over chrome, sun-faded clear coat, street dust |

| He asks about the car | The first sound, an old telephone, was too quiet to hear, and the first frame was black | Scroller | The film opens on the ring and the words بابا بيتصل. All six calls now ring |
| He asks about the car | Red paint turned plum in the rain scene | Owner | Blue held back in red paint only |
| Hidden | The salon carpet was a flat red slab | Egyptian viewer | A Persian-style rug drawn and knotted in code, `scenes/rugmap.py` |
| Hidden | In the reveal the car was cropped at both ends, its paint looked stained, and the wheels carried a carmaker's badge | Owner, brand manager | Photo retouched (`scenes/lcprep.py`), camera steps back to show the whole car. The retouch removes reflections of the shop, not damage: the film makes no before and after claim |

| Five films with a voice | Eighteen voice cuts started a fraction late, so words such as وصلت lost their first syllable. Two soft lines were close to lost under the street | Editor, by transcribing every finished film | `tidy()` in `eng.py` walks every cut back to the silence before the word, `even()` lifts soft lines. All five were given the new sound and transcribed again |
| Hidden | In the reveal, the made-up frames between rendered ones showed a see-through edge on the cover | Editor | Every frame of that second is now rendered |
| Hidden | Found after sending: in the half second before the lift, made-up frames tore small holes along the cover's bottom edge (24.1 to 24.7 s, both tall versions) | Editor | Every moving frame rendered (`queue_pull.sh`), all three versions exported again, checked frame by frame and sent as replacements |
| Hidden | One caption was still fading while the next came in | Editor | Fixed in all films. Find it, It wasn't dirt, The people and He asks were exported again (`queue_caps.sh`), each caption change checked frame by frame, and sent as replacements |

## The Samurai pilot: what the review found, and what was done
The first full cut was reviewed from its pictures before the client saw it. It was not good enough to send, so it was drawn again.

| Problem | Action |
|---|---|
| The bonnet close-up is the shot that explains the mark. The sunlight did not cross it, and a glint looked like a second scratch | Three new full-size renders with a real shadow edge (`scenes/pilot_bonnet.py`). The mark fades as the sun arrives, the glint is painted out |
| Hamada floated in front of his own car door | He is now masked inside the window, with his arm over the sill, and sits behind the windscreen in the front view |
| Taking off the hat left two hats on screen | One hat, which moves from his head to his lap |
| The long walk crossed the same corner five times | Different corners, shutters and light for each part of the walk |
| The aunt and the boy rose up out of nowhere in front of the car | They come in along the pavement |
| Hands left the knees when he bowed, shoulders had gaps, sandals were seen through his legs | Rig corrected in `sami.py`, so every later episode has the fix |
| Some shadows fell the wrong way | Corrected in `comp.py` |
| Some painted letters were cut off at the edges | Wider margin in `eng.py` |
| Nobody asked "what is that noise?", so the frying joke came from nowhere. Nobody said why he starts to walk | Two lines recorded in all three voices: إيه الصوت ده؟ and نزلت أدوّر عليه. |
| The last word of a joke disappeared too soon, some captions crossed a cut, and it was not clear when a voice was on the telephone | Captions rebuilt: short words stay 1.5 s, none crosses a cut, a telephone voice is yellow |

### Second look: four fresh reviewers on the finished version A (23 December)
They had not seen the making of it. Two checked the drawing, one the story and words, one the brand. What they found, and what was done:

| Where | What was wrong | What was done |
|---|---|---|
| 0:22 to 2:48, most closer shots | Uncle Ragab vanished whenever the camera came closer, and his chair was empty when the car arrived. The film says he never leaves that chair | He is now in every shot whose picture includes his place, with the chair rendered for each view (`scenes/pilot_chair.py`) |
| 2:14 | The car drove itself home: nobody at the wheel until the horn | Hamada drives from the first frame. The window was tracked frame by frame |
| 2:16 to 2:50 | The waving arm lay on the door like a loose block | Redrawn from the shoulder, elbow on the sill, only the forearm outside |
| 2:28 to 2:36 | The mark was not on the car when the Samurai pointed at it, then it was large, pale and rubbed out in a third of a second. The bonnet jumped from sun to shade between two shots | The mark is there when he points, finer, and closes over about a second after the sun reaches it. A cloud now crosses the street before the close-up |
| 0:44 | The hat went behind his sleeves as he took it off | The hat is in front, only the hands hold it |
| 0:47 and 0:53 | The hat was back on in a jump, and he was suddenly standing | The phone call is seen from close up, and he gets up and leaves the picture before the cut |
| 0:53 to 1:05 | Black hat on a black gate | A hairline of bare paper round him |
| 1:05 | One caption for two speakers in the split screen, and the pan slid out of the hand | Each caption stands under its speaker, the voice on the phone in yellow. The pan turns about the fist |
| 1:33 | The passer showed five fingers before being asked, on a squashed arm | The hand is down until the answer, then a whole arm |
| 2:12 | Ragab's hand fell across the Samurai's face | It goes back the way it came, over the hat |
| all through | Ragab's lap was drawn as two round shapes with a line between | One cloth over two knees |
| all through | The five on Hamada's shirt read as the letter O | Drawn as the Arabic figure |
| 2:48 | The aunt had been "dropped off" and was still there. The Samurai jumped from one side to the other | She is gone, the boy stays by the car, and the Samurai walks in from where the last shot left him |
| subtitle files | The last line gave the ending away in one block. Lettering and the crowd's shout were missing in English | One breath at a time, 80 Arabic and 86 English entries per voice |

### Third look: three new reviewers, each finding checked by a second reviewer (23 December)
Nothing found that would stop the film going out. What was still worth fixing, and what was done:

| Where | What was wrong | What was done |
|---|---|---|
| every shot with the grey shutter | Stone showed between the lower slats, as if the shutter were a fence | Painted solid in all the background plates (`scenes/pilot_shutter.py`). The untouched renders are kept |
| 0:26 | The cat was at the step for one frame at each end of the fast day | It comes and goes inside the shot |
| 0:24 | "= 300" ran into Ragab's sleeve | Moved clear of him |
| 0:44 | The hat came down through his face | He lifts it clear of his head first, then brings it down in front |
| 0:53 | A third of a second with no head in the picture | He leaves the picture on the cut |
| 0:48 to 1:05 | A loose scrap of white at the shoulder whenever an arm was raised, and the telephone lines started at his elbow | Shoulder corrected in `sami.py` for every later episode. The lines start at the phone |
| 1:33 | The seated neighbour looked taller than the man standing in front of him, and the black hat was lost against the gate | A closer view, his chair is outside it. The same hairline of paper round the Samurai as at the door |
| 1:54 | From above, Ragab's place was empty | He is in his chair |
| 2:31 to 2:48 | The boy's sleeve covered his cheek. He vanished for one shot and came back | Arm redrawn from the shoulder. He drops out of the picture before the cut and has gone in with his aunt |
| 2:48 | The Samurai jumped to the far left | He stands where the last shot left him |
| captions | Two captions ran three frames over a cut, "the traffic!" was given away early | Every caption ends before the cut. That line is now two captions |
| sound | The last word and a few other quiet words were 5 to 9 dB under the rest | Lifted, and the music waits for them. The weakest phrase is now 6 to 8 LU above everything else |
| 2:32 and 2:37 | The effect that makes the boy's voice young blurred his consonants. A speech recogniser could not read either line | A cleaner method that keeps the consonants sharp (`young()` in `pilot_snd.py`). The first line is now read correctly, "راحت فين؟!" nearly: a person must still listen to it |
| English subtitles | Several lines were stiff or too fast to read | Rewritten, and each stays up as long as the silence after it allows |

Left as it is: the S of AUTO FILMS runs into the bar in the TAKAI logo. It does so in the supplied logo file, and the logo is not ours to redraw.

Left as it is: the quiet seconds at 0:05 and the wordless count at 0:23 are the joke's timing. The small yellow rope across the driver's window belongs to the load.

## Scores
| Film | Originality /20 | Emotion /20 | Picture /15 | Story /15 | Brand /10 | Sound /10 | Technical /10 | Total |
|---|---|---|---|---|---|---|---|---|
| SUPAKOTO 1, He asks about the car | 17 | 19 | 13 | 14 | 9 | 7 | 9 | **88** |
| SUPAKOTO 3, The people you love | 18 | 18 | 13 | 14 | 9 | 7 | 9 | **88** |
| TAKAI 3, The distance | 18 | 17 | 13 | 14 | 9 | 7 | 9 | **87** |
| TAKAI Samurai pilot, Five minutes | 18 | 15 | 13 | 15 | 9 | 7 | 9 | **86** |
| TAKAI 1, Hidden | 18 | 16 | 13 | 14 | 9 | 7 | 9 | **86** |
| TAKAI 4, Fabrika | 18 | 16 | 12 | 15 | 9 | 7 | 9 | **86** |
| SUPAKOTO 2, It wasn't dirt | 17 | 17 | 12 | 14 | 8 | 7 | 9 | **84** |
| TAKAI 2, [Sound] | 17 | 15 | 12 | 14 | 9 | 7 | 9 | **83** |
| SUPAKOTO 4, Find it | 16 | 15 | 13 | 12 | 9 | 7 | 9 | **81** |

For the pilot, "Emotion" is how funny and likeable it is. It is the one film here whose score depends on an Egyptian laughing at it, and no Egyptian has been asked yet.

None of these reaches 90, and it would be dishonest to write that it does. What would move them most: an Egyptian ear on the voices and lines (up to 3 points each), and one day of real filming at the shop for Find it and It wasn't dirt (picture and brand).

## Rules added for every later film
1. The first frame must already contain the idea.
2. If a mark disappears, the viewer must be able to say why, and the reason must be true.
3. No recognisable person who has not agreed to appear.
4. Measure the finished MP4, not only the sound master.
5. A wide version is a new layout, never a crop.
6. Export voice, effects and music separately and measure the voice against the other two. At least 7 LU above, measured to ITU-R BS.1770 on the separate tracks.
7. Anything that travels between two rendered frames is cut out and moved whole, never blended.
8. Test one still from every scene before every export, not only the scene that changed.
