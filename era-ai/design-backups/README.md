# Design backups

## Homepage before the 3D reel (saved 2 Nov 2026)

`src/components/home/EngineHero.tsx` was the homepage opener and `EditPlan` lived inside `Hero`.
The 3D corridor, pinned scenes and sample wall are in `src/components/home/cinema/`.

**To go back:** revert the commit titled "Homepage: 3D reel corridor and scroll scenes".

## Homepage before the blueprint (saved 14 Oct 2026)

The homepage's "How it works" section was the three-step list in
`src/components/home/Process.tsx` ("Three moves from raw clip to finished edit": Set your style →
Drop in your footage → Pay in credits, get the edit). The whole site at that point is commit
`f7a4440`.

The blueprint (`src/components/home/Blueprint.tsx`) replaced it on the homepage only.
`Process.tsx` was left untouched, so nothing is lost.

**To go back:** in `src/app/page.tsx`, swap `<Blueprint />` for `<Process />` (and the import), or
revert the commit titled "Homepage blueprint". Or just ask Claude to "restore the old homepage".
