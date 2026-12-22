# Small Worlds

Small incremental games for the phone, all run by one engine. Inspired by Shark Game (ideas and pacing, no code taken).

- Play: https://chrdamico.github.io/smallworlds/ (every push to `main` is tested and deployed)
- `npm test`: data checks, plus bots that must finish every world in a sensible time (about 2 s)
- `npm run play [world]`: how each world plays, in numbers. Add `-- --trace=60` for a minute-by-minute log
- `node tools/shots.mjs 300,1000`: plays the real page in headless Chrome, pictures go to `shots/`
- `node tools/inbox.mjs`: feedback sent from the phone
- `docs/ENGINE.md`: how to write a world. `docs/DESIGN.md`: what makes one fun, and what we learned. `docs/JOURNAL.md`: what was done and what is next
