# Evolution on two legs

[Polski](README.pl.md)

Little people nobody taught to walk learn to run and to box, in the browser. In the first generation everyone falls over at the start. The best ones have children, the children are slightly different, and so on.

No gait is programmed. Evolution only sees the result. The interface is in Polish.

**Play:** https://byterpp.github.io/ewolucja-stworkow/

![A generation racing in the stadium](docs/bieg.jpg)

## What you can do

- **Race:** watch 16 of the 80 people of a generation in a stadium, on dunes, stairs, logs, ice and the Moon.
- **Fight:** the final of each generation in the ring. How much a blow hurts depends on how fast the hand or foot really lands.
- **Fight the champion yourself:** arrows to step, guard and duck, `A` `S` `D` to punch, `Z` `X` to kick. There are buttons on touch screens.
- **Skip 10 or 50 generations** and see the difference.
- **Race the ancestors**, or let the champion fight one of them.
- **Bet** pretend coins on races and fights.
- **Grab someone and throw them**, or send a link to them: the whole genome fits in the address.

A point on the chart opens the champion of that generation. Space pauses, dragging turns the view, the wheel zooms. Progress is saved in the browser.

![The final in the ring](docs/walka.jpg)

## Run it

```
npm install
npm run dev      # development server
npm test
npm run build    # one self-contained file: dist/index.html
node narzedzia/pomiar.js stadion 90 1   # learning to run: track, generations, random seed
node narzedzia/walki.js 20 1            # learning to fight: generations, random seed
```

## How it works

| Part | Solution |
|---|---|
| Body | 13 rigid parts and 12 joints with human strength and range of motion, 480 physics steps per second (XPBD, written from scratch) |
| Running | A rhythm for every joint plus a sense of balance. Evolution decides how much of each. Nothing holds a runner up |
| Learning | 80 runners learn in four separate schools that exchange their best every 8 generations, so the whole population gets stuck on one bad idea less often |
| Fighting | The kinds of blows are given. Evolution decides when to use which, and the stance, strength and build of the body |
| Look | Skin grows around the skeleton (surface nets) and bends with it on the GPU. Kits, hair, track, grass and the audience are computed in shaders, with no image files |
| Same result on screen and in the background | Web Workers and the page run the same code with a fixed step, and genes move in the same steps as the text in a link |

**Simplifications:** movement happens in one plane, so nobody can fall sideways. Fighters get help with balance and with getting up, runners do not.

**Measured** in the stadium, 12 different starts, 60 generations each: the best runner covers 5 to 57 m in 14 seconds, usually about 37 m. In the first generation the record is usually about 1 m. With one school instead of four the usual result was about 23 m.

MIT licence. Libraries used: [three.js](https://threejs.org) (MIT), the [Archivo](https://fonts.google.com/specimen/Archivo) typeface (OFL).
