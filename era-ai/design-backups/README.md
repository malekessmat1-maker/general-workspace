# Design backups

## Homepage before the blueprint (saved 14 Oct 2026)

The homepage's "How it works" section was the three-step list in
`src/components/home/Process.tsx` ("Three moves from raw clip to finished edit": Set your style →
Drop in your footage → Pay in credits, get the edit). The whole site at that point is commit
`f7a4440`.

The blueprint (`src/components/home/Blueprint.tsx`) replaced it on the homepage only.
`Process.tsx` was left untouched, so nothing is lost.

**To go back:** in `src/app/page.tsx`, swap `<Blueprint />` for `<Process />` (and the import), or
revert the commit titled "Homepage blueprint". Or just ask Claude to "restore the old homepage".
