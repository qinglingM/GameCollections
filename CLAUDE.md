# Project conventions
The playable website is dist/. Serve it as plain static files. Standalone games go in dist/games/<slug>/. Keep links relative and pin optional CDN dependencies. Games must still offer an informative fallback or a playable alternative when a CDN fails.
The hand-authored .games list on the homepage is the game catalog. Newest goes first. Update the sitemap, icon, thumbnail, localized names, share metadata and discovery controls together. Use your own art, code, brand and service accounts.
Read GAME_WORKFLOW.md before adding games. Keep approved specs in .claude/specs/. Run node scripts/check.cjs before a release. Publish the static directory only. Push to public hosting or announce a launch after the owner confirms the timing.
