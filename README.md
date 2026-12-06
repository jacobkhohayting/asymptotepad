# AsyPad

Draw geometry with the mouse or a finger and get Asymptote code as you go.

AsyPad is a single web page. You click to place points, lines and circles on a grid; the Asymptote code under the drawing rewrites itself on every change. When the picture looks right, press **Copy code** and paste it into a `.asy` file, a LaTeX document or an AoPS post. There is no server and nothing to install.

## Put it online with GitHub Pages

The whole app is `index.html`.

1. Create a public repository on GitHub, for example `asypad`.
2. Add `index.html` to it (**Add file**, **Upload files**, commit).
3. Open the repository's **Settings**, then **Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**, choose the `main` branch and the `/ (root)` folder, and press **Save**.
5. Shortly afterwards the page is live at `https://your-name.github.io/asypad/`.

It runs the same way on Vercel or Netlify (no build command, no framework), or straight from disk: open `index.html` in a browser.

The page loads two things from the web: the interface font (Recursive, from Google Fonts) and KaTeX (from cdnjs) to typeset the labels on the canvas. Without a connection it still works, with plainer lettering.

## What you can do

**Draw**

- **Type in the code.** The code box is editable: change a coordinate, a pen or a label and the drawing follows; new `pair`, `draw`, `dot`, `label`, `fill` lines become real objects. Loops, variables and functions are kept as written and drawn by a small built-in reader (`src/25-asyrun.js`), which is checked against Asymptote itself in `test/core-code.js`.
- **Duplicate and paste.** Double-click a shape to select all of it, then Duplicate (Ctrl+D) or copy and paste.
- **Maths keys.** Click in any label box and a pad opens with roots, fractions, powers, degrees, Greek letters and geometry signs. Radius, length and coordinate boxes also take `sqrt(3)`, `2√3`, `3/2` or `pi/3`.
- Points, segments, lines, polygons, text. Points are named A, B, C as you go.
- A point placed on a line or circle stays on it; a point placed on a crossing is the intersection and follows it.
- Circles by centre and point, by radius, through three points, on a diameter, with a radius copied from two points (compass), arcs, incircles and excircles.
- A segment of an exact length.

**Construct**

- Midpoint, intersections, perpendicular (with its foot), parallel, angle bisector, perpendicular bisector.
- Reflect a point in a line or a point, rotate a point by an angle.
- Incentre, circumcentre, centroid, orthocentre.
- Tangent at a point of a circle, both tangents from a point, the common tangents of two circles.
- A circle tangent to any three things: lines, circles or points. Where there are several answers you pick one.
- A circle with a given centre that touches a line or another circle.

Everything is a live construction. Drag a point and whatever was built on it follows, and so does the code.

**Cut lines where you want**

Select any segment or line and drag the two diamonds just past its ends. Pull outwards to extend, inwards to cut. An end catches on every crossing with another line or circle and stays attached there. In the code this is written as `interp(A, B, -0.3)--interp(A, B, 1.25)`.

**Mark**

- Tick marks for equal lengths: one to four ticks, or a cross, ring or wave. These use Asymptote's `markers` package (`StickIntervalMarker` and friends).
- Arrows at either end or in the middle (one to three, solid or open) for parallel lines.
- Angle marks with one to three arcs, ticks, fill and a label; right angles get a square.
- Labels on segments, including the measured length; free text with maths.

**Style**

- Colour from a palette of Asymptote's named colours, a second named set, or any colour.
- Thickness per object, or for the whole figure.
- Solid, dashed, dotted, dash-dot, long dashes, with your own dash and gap lengths.
- An exact number of dashes or dots on a line, circle or arc.
- Fills for polygons, circles and angle sectors, with strength (how pale) and opacity.
- Point size and shape (solid, hollow, name only), tick length, angle radius.

**Figure and fonts**

- `size(8cm)` or `unitsize(1cm)`, whichever you prefer.
- Font size, and a list of LaTeX font packages: Computer Modern, Times (`mathptmx`, `newtx`), STIX Two, Utopia (`fourier`), Palatino (`mathpazo`, `newpx`), Kp-Fonts, Libertine, Charter, Garamond, Cochineal, Baskerville, Century Schoolbook, Noto, Concrete and Euler, and several sans-serif families. You can also type any other package name, and add your own preamble lines.
- Graphs of functions and numbered axes for coordinate geometry.

**Get the code**

- Always current, under the drawing. Copy it or download it.
- Three forms: plain `.asy`, LaTeX (`\begin{asy} ... \end{asy}`), AoPS (`[asy] ... [/asy]`).
- Click something in the drawing to light up its lines of code; click a line of code to select what it draws.
- Add your own Asymptote lines, which are appended untouched.

The **Guide** in the top bar explains every tool. **Ask how** answers questions such as "how do I make a dashed circle with 20 dashes" from a built-in list, and offers to pick the right tool for you. **Examples** loads seven finished constructions to pull apart.

## Using the code

```
asy -f pdf figure.asy
```

The generated code needs only what ships with Asymptote: `markers` for tick and angle marks, `graph` when you use graphs or axes. Font choices need the matching LaTeX packages in your TeX installation.

A typical result:

```asy
import markers;
size(8cm);
defaultpen(fontsize(10pt));
dotfactor = 8;

// points
pair A = (1.2, 4.5);
pair B = (0, 0);
pair C = (6, 0);

// fills
fill(A--B--C--cycle, rgb("e6ffff"));

// angle marks
markangle("$\alpha$", n=2, radius=12, C, B, A, red);

// lines and circles
draw(A--B, StickIntervalMarker(1, 2, size=6, space=2.5));
draw(B--C);
draw(interp(C, A, -0.3)--interp(C, A, 1.25), blue+dashed);
for (int i = 0; i < 24; ++i) draw(arc((3, 1.61), 3.405, 360*i/24, 360*(i+0.5)/24), orange);

// points and names
dot("$A$", A, dir(85));
dot("$B$", B, dir(-150));
dot("$C$", C, dir(10));
```

## How true the preview is

The canvas follows Asymptote's own rules rather than approximating them: pen widths and dot sizes in bp, the way Asymptote stretches a dash pattern to fit a path, the sizes of the `markers` shapes, the label alignment rule, and the scaling that `size()` applies. In the tests, the scale AsyPad predicts for `size(8cm)` matches the one Asymptote computes to within a fraction of a percent on most of the example figures.

Two things are stand-ins: fonts other than Computer Modern are shown with a similar-looking face, and unusual TeX is drawn by KaTeX, not a TeX engine.

## Keyboard

| Key | Does | Key | Does |
| --- | --- | --- | --- |
| V | Move | M | Midpoint |
| P | Point | I | Intersection |
| S | Segment | A | Angle |
| L | Line | K | Ticks |
| G | Polygon | F | Fill |
| C | Circle | T | Text |
| R | Circle with radius | 3 | Circle through 3 points |
| Esc | Cancel, then back to Move | Enter | Close a polygon |
| Delete | Delete the selection | Arrow keys | Nudge the selection |
| Ctrl+Z | Undo | Ctrl+Shift+Z | Redo |
| + and - | Zoom | 0 | Fit in view |
| Space + drag | Move the view | Alt + drag | Ignore snapping |

On a phone or tablet: tap where you would click, drag with one finger, move and zoom the view with two.

## Changing AsyPad

`index.html` is built from the files in `src/`. You only need Node.

```
node build.js          # writes index.html
npm test               # core tests; compiles the generated code if asy is installed
```

| File | What is in it |
| --- | --- |
| `src/10-geom.js` | Geometry and the construction model (no browser needed) |
| `src/20-asy.js` | Colours, fonts, label rules, figure scaling, the Asymptote writer |
| `src/30-render.js` | The canvas preview |
| `src/40-tools.js` | Tools, picking, dragging, undo |
| `src/50-panels.js` | Tool rail, style panel, code panel |
| `src/60-content.js` | The guide and the built-in answers |
| `src/61-examples.js` | The examples (generated by `test/build_examples.js`) |
| `src/70-app.js` | Start-up, saving, menus, keyboard, help |
| `src/00-style.css`, `src/index.html` | Styles and the page shell |

The browser tests in `test/browser-*.js` drive the page with Playwright. They use local copies of KaTeX and the interface font so they can run offline:

```
npm i --no-save playwright katex@0.16.9 @fontsource-variable/recursive
mkdir -p test/out
cp -r node_modules/katex/dist test/out/katex
cp node_modules/@fontsource-variable/recursive/files/recursive-latin-full-normal.woff2 test/out/recursive.woff2
npm run test:browser
```

## Ask how, and Claude

Wherever the page runs, **Ask how** answers from its built-in list. When the page is opened inside Claude as an artifact, it can pass the question to Claude instead and show the reply. Nothing is sent anywhere otherwise.
