# porto

Calvin Wu's portfolio: a dark room with an old TV, and the TV is the menu.

```sh
pnpm install
pnpm dev   # http://127.0.0.1:5300, or set HOST and DEV_ORIGINS
```

- `src/content.ts`: all the text. Edit this to update the site.
- `src/tv/`: the scene, built in code with three.js. `room.ts` is the furniture, `screen.ts` draws the TV picture, `shaders.ts` is the CRT and low-res look.
- `src/components/PlainText.tsx`: the same content as a normal page, for search engines, screen readers and the "Text version" button.
