# Object films: 4 for TAKAI, 4 for SupaKoto

Everything on screen is a 3D object or drawn type rendered from the code in this folder (Blender Cycles, driven by Python).
No AI-generated video, images, voice or music. These are illustrations made in 3D, not footage of a real product test.

| Brand | Film | Length | Scene | Edit and sound | Music (Pixabay) |
|---|---|---|---|---|---|
| TAKAI | Kintsugi | 31.8 s | `kintsugi3d.py` | `kintsugi.py` | 120597 (HarumachiMusic) |
| TAKAI | Saya | 28.8 s | `saya3d.py` | `saya.py` | 141355 (Monument_Music) |
| TAKAI | The Garden | 27.0 s | `garden3d.py` | `garden.py` | 140474 (NourishedByMusic) |
| TAKAI | Daruma | 28.8 s | `daruma3d.py`, `daruma_tex.py` | `daruma.py` | 490663 (Alec_Koff) |
| SupaKoto | The Toy | 27.8 s | `toy3d.py`, `prints.py` | `toy.py` | 155583 (The_Mountain) |
| SupaKoto | The King | 26.0 s | `king3d.py` | `king.py` | 633037 (Sub_Clair) |
| SupaKoto | Domino | 23.0 s | `domino3d.py`, `prints.py` | `domino.py`, `domino_t.py` | 552507 (AlexGrohl) |
| SupaKoto | 90th Minute | 26.3 s | `match3d.py` | `match.py` | 267451 (9JackJack8) |

Tracks marked as AI-made on Pixabay were not used. Sound effects are from Mixkit (free licence); low hits, air and the held chord under quiet moments are made in code.

## Credit line needed
The modern car in all eight films is "Car Concept" by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, **CC BY 4.0**
(https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept). Repainted, third-party marks removed.
Put this in the post description: `3D car model: "Car Concept" by Eric Chadwick / Darmstadt Graphics Group, CC BY 4.0 (modified)`

## Free assets, no credit needed
- Toy car: "Toy Car", glTF Sample Assets, CC0.
- Poly Haven, CC0: antique katana, football, moon rock, boulders, dark wood, sand, asphalt, brick, plaster.
- Fonts under the SIL Open Font License: Yuji Syuku, Shippori Mincho B1.
- Bowl, daruma, sheath, chess set, dominoes, toy packaging and rake: modelled here.

## Claims
TAKAI: scratches heal themselves (takaifilms.jp) and the warranty of up to 15 years supplied by the client. Nothing else is claimed.

## Rebuild
`run.sh` renders the frames named in the queue file, `film.sh FILM` edits, mixes, exports and checks one film, `stills.sh FILM 2,8,12` makes check pictures.
