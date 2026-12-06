/* ============================================================================
   AsyPad interface, part 4: the guide and the built-in answers for "Ask how".
   Fixed text written for this page; nothing here comes from a user.
   ========================================================================== */

var GUIDE = [
  { id: 'start', title: 'Start here', html: `
<p>You draw on the grid, and the Asymptote code under the drawing rewrites itself as you go. There is nothing to compile here: when the picture looks right, press <b>Copy code</b> and paste it into your <code>.asy</code> file, your LaTeX document or an AoPS post.</p>
<ol>
<li>Pick a tool on the left. The grey strip above the drawing always says what to click next.</li>
<li>Click on the grid. Most tools want two or three clicks. You can also press, drag and let go.</li>
<li>Pick <b>Move</b> (or press <kbd>V</kbd>) and click anything you drew. The panel on the right now shows every setting for that one thing: colour, thickness, dashes, ticks, arrows, label.</li>
<li>Drag a point. Everything built on it follows, and so does the code.</li>
</ol>
<p>With nothing selected, the right-hand panel shows settings for the whole figure: its size, the default line thickness, the font. <b>Examples</b> in the top bar loads finished drawings you can pull apart.</p>` },

  { id: 'view', title: 'Moving around and fixing mistakes', html: `
<table><tr><th>To do this</th><th>Do this</th></tr>
<tr><td>Move the view</td><td>Drag empty space with the Move tool. With any other tool, hold <kbd>Space</kbd> and drag, or drag with the right mouse button. On a touch screen use two fingers.</td></tr>
<tr><td>Zoom</td><td>Mouse wheel, pinch, or the <b>+</b> and <b>&minus;</b> buttons. <b>Fit</b> (or <kbd>0</kbd>) shows the whole drawing.</td></tr>
<tr><td>Select</td><td>Click it with the Move tool. Hold <kbd>Shift</kbd> to add more.</td></tr>
<tr><td>Select a whole shape</td><td>Double-click one of its lines, or select one and press <b>Select whole shape</b>. Everything joined to it is selected, so it moves, restyles and copies as one piece.</td></tr>
<tr><td>Select with a box</td><td>Tick <b>Select several</b> and drag a box round the things you want (mouse or finger), or hold <kbd>Shift</kbd> and drag.</td></tr>
<tr><td>Copy a shape</td><td>Select it and press <b>Duplicate</b> (<kbd>Ctrl</kbd>+<kbd>D</kbd>). The copy appears beside it, already selected: drag it where you want. <kbd>Ctrl</kbd>+<kbd>C</kbd> and <kbd>Ctrl</kbd>+<kbd>V</kbd> work too, even into another drawing.</td></tr>
<tr><td>Change text on the drawing</td><td>Double-click a name, a label or a piece of text and type.</td></tr>
<tr><td>Undo, redo</td><td>The buttons at the top right, or <kbd>Ctrl</kbd>+<kbd>Z</kbd> and <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>.</td></tr>
<tr><td>Delete</td><td>Select it and press <kbd>Delete</kbd>, or use the Delete button in the panel. Anything built on it goes too.</td></tr>
<tr><td>Stop a tool half way</td><td><kbd>Esc</kbd>, or the Cancel button in the strip.</td></tr>
<tr><td>Place points exactly</td><td><b>Snap</b> puts new and dragged points on the fine grid lines. Turn it off, or hold <kbd>Alt</kbd> while dragging, to place them freely. A selected free point also has x and y boxes in the panel.</td></tr>
</table>` },

  { id: 'points', title: 'Points and their names', html: `
<p>The <b>Point</b> tool places a point where you click. It is smart about where that is:</p>
<ul>
<li>On empty grid it makes a free point you can drag anywhere.</li>
<li>On a line, circle, arc or graph it makes a point that stays on it when dragged.</li>
<li>Where two things cross it makes their intersection, which follows them.</li>
</ul>
<p>Every other tool does the same when it needs a point, so you rarely need the Point tool by itself.</p>
<h3>Names</h3>
<p>Points are named A, B, C and so on as you draw. To change a name, select the point (or double-click it) and type in <b>Name</b>. Type <code>P'</code> for a prime, <code>O_1</code> or <code>A_{12}</code> for a subscript, <code>\\omega</code> for a Greek letter. AsyPad keeps each name clear of the lines around it. To put it somewhere else, drag the name on the canvas or use the arrow buttons under <b>Position</b>; <b>Auto</b> hands control back.</p>
<p>Untick <b>Show the name</b> to keep the dot without a label. Under <b>Dot</b> you can make the point hollow, change its size or colour, or hide the dot and keep only the name. To stop naming new points, untick <b>Name new points</b> in the figure settings.</p>` },

  { id: 'lines', title: 'Segments, lines and where they stop', html: `
<p><b>Segment</b> joins two points. <b>Line</b> does the same but runs past both of them.</p>
<p>Every segment or line can be made longer or shorter at either end. Select it and you will see two small diamonds just past its ends:</p>
<ul>
<li>Drag a diamond outwards to extend the line, or inwards to cut it short.</li>
<li>As you drag, the end catches on every place the line crosses something else. Let go there and the end stays attached: move the circle it stops at, and the line still stops at the circle. An attached end shows a filled diamond.</li>
<li>Hold <kbd>Alt</kbd> to stop it catching.</li>
</ul>
<p>The panel has the same control as buttons and sliders under <b>Where it starts and stops</b>: Segment, Longer both ways, Past one end, and <b>To the edges</b>, which runs the line right across the view.</p>
<p>In the code a cut line is written with <code>interp</code>, for example <code>draw(interp(A, B, -0.3)--interp(A, B, 1.25));</code>, so the two numbers are easy to tweak by hand.</p>
<h3>A segment of an exact length</h3>
<p>Pick <b>Set length</b>, type the length in the strip, click the start, then click in the direction it should go. The far end can be swung round afterwards but always stays that far away.</p>` },

  { id: 'circles', title: 'Circles and arcs', html: `
<table><tr><th>Tool</th><th>What you click</th></tr>
<tr><td>Circle</td><td>The centre, then a point on the circle. Switch the strip to <b>Touching a line or circle</b> and the second click picks what the circle should be tangent to instead.</td></tr>
<tr><td>Radius</td><td>Type the radius in the strip, then click the centre. The radius can be changed later in the panel.</td></tr>
<tr><td>3 points</td><td>Three points on the circle. This is the circumcircle of a triangle.</td></tr>
<tr><td>Diameter</td><td>The two ends of a diameter.</td></tr>
<tr><td>Compass</td><td>Two points whose distance becomes the radius, then the centre.</td></tr>
<tr><td>Arc</td><td>The centre, where the arc starts, and the direction where it ends. Arcs run anticlockwise, so click the ends in that order.</td></tr>
<tr><td>Incircle</td><td>The three corners of a triangle. Switch the strip to <b>Excircle</b> for the circle outside, opposite the first corner you click.</td></tr>
<tr><td>Tangent circle</td><td>Any three things the circle should touch. See the next section.</td></tr>
</table>
<p>Select a circle and press <b>Mark the centre</b> to get its centre as a point. Under <b>Inside</b> you can fill it.</p>` },

  { id: 'tangent', title: 'Tangents and tangent circles', html: `
<h3>Tangent lines</h3>
<p>Pick <b>Tangents</b>, then:</p>
<ul>
<li>click a point <i>on</i> a circle and the circle, for the tangent at that point;</li>
<li>click a point outside a circle and the circle, for both tangents through the point, with their points of contact;</li>
<li>click two circles, for their common tangents. Up to four dashed candidates appear. Click each one you want, or press <b>Keep all</b>, then <b>Done</b>.</li>
</ul>
<h3>Circles tangent to things</h3>
<p><b>Tangent circle</b> takes any three of: lines or segments, circles, points. It finds the circle touching all three (passing through the points). There are often several answers, up to eight; they appear dashed and you click the one you want. If you picked the wrong one, select the circle and press <b>Try the next answer</b>.</p>
<p>Typical uses: a circle inside an angle that also touches another circle; a circle through two points touching a line; the circle touching three sides when the Incircle tool does not fit.</p>
<p>For a circle with a known centre that touches a line or another circle, use <b>Circle</b> with the strip set to <b>Touching a line or circle</b>.</p>
<p>All of these stay tangent when you drag the things they depend on.</p>` },

  { id: 'construct', title: 'Constructions', html: `
<table><tr><th>Tool</th><th>What it makes</th><th>What you click</th></tr>
<tr><td>Midpoint</td><td>The midpoint</td><td>A segment, or two points</td></tr>
<tr><td>Meet</td><td>Every intersection of two things</td><td>Two lines or circles. Or just use Point on the crossing.</td></tr>
<tr><td>Perpendicular</td><td>From a point to a line, with its foot. If the point is on the line, a perpendicular line through it.</td><td>A point and a line, either order</td></tr>
<tr><td>Parallel</td><td>A line through a point, parallel to another</td><td>A point and a line</td></tr>
<tr><td>Bisector</td><td>The angle bisector from a corner</td><td>A point on one arm, the corner, a point on the other arm</td></tr>
<tr><td>Perp. bisector</td><td>The perpendicular bisector</td><td>A segment, or two points</td></tr>
<tr><td>Reflect</td><td>The mirror image of a point</td><td>The point, then a line or a centre point</td></tr>
<tr><td>Rotate</td><td>A point turned by the angle in the strip</td><td>The point, then the centre</td></tr>
<tr><td>Centre</td><td>Incentre, circumcentre, centroid or orthocentre</td><td>The three corners</td></tr>
</table>
<p>Constructed lines can be lengthened and cut with their diamonds like any other line. To keep a helper line for building but leave it out of the picture, select it and press <b>Hide from figure</b>. It stays on the canvas as a faint dotted line and is left out of the code.</p>
<p>A constructed point cannot be dragged by itself, because it is defined by other things. Press <b>Detach</b> in its panel to turn it into an ordinary free point.</p>` },

  { id: 'marks', title: 'Tick marks, arrows and angles', html: `
<h3>Equal lengths</h3>
<p>Fastest way: pick <b>Ticks</b>, choose one, two or three ticks in the strip, and click every segment that should carry them. Click a marked segment again to clear it. Or select a segment and use <b>Ticks</b> in the panel, where you can also switch the mark to a cross, a ring or a wave, and slide it along the segment.</p>
<p>These are written with the <code>markers</code> package, for example <code>StickIntervalMarker(1, 2, size=6)</code>. The length and spacing of all ticks are in the figure settings.</p>
<h3>Arrows and parallel marks</h3>
<p>Select a segment and choose an <b>Arrow</b>: at the end, the start, both, or in the middle. A middle arrow is the usual mark for parallel lines; you can have one, two or three, solid or open.</p>
<h3>Angles</h3>
<p>Pick <b>Angle</b> and click a point on one arm, the corner, and a point on the other arm. A right angle gets a square automatically. In the panel you can choose one, two or three arcs, add ticks to the arc, change the radius, fill the sector, and give it a label. <b>Measure</b> writes the size in degrees and keeps it up to date.</p>
<p>The mark goes on the smaller angle. Tick <b>Mark the outside angle</b> for the reflex one.</p>` },

  { id: 'style', title: 'Colour, thickness, dashes and dots', html: `
<p>Select something and the panel shows its style.</p>
<ul>
<li><b>Colour.</b> Click a balloon. The first row is Asymptote's own colours, so the code says <code>red</code> or <code>heavygreen</code>. The second row is an extra set; the code declares each one you use as a named pen. <b>More colours</b> has the rest of Asymptote's list and a picker for any colour at all.</li>
<li><b>Thickness.</b> A slider, in bp like Asymptote's <code>linewidth</code>.</li>
<li><b>Style.</b> Solid, dashed, dotted, dash and dot, or long dashes.</li>
</ul>
<h3>Choosing the number of dashes or dots</h3>
<p>With a dashed or dotted style chosen, type a number into <b>How many</b>. A circle with 24 there gets exactly 24 dashes; a segment with 12 gets 12, starting and ending on a dash. Leave it empty and Asymptote spaces them itself. <b>Dash length</b> and <b>Gap</b> change the proportions either way.</p>
<p>An exact count is written as a short loop, so it holds at any figure size:</p>
<pre>for (int i = 0; i &lt; 24; ++i) draw(arc(O, 2, 360*i/24, 360*(i+0.5)/24), red);</pre>
<p>To restyle several things at once, select them all first. To change the starting thickness for everything, click empty space and use <b>Line thickness</b> in the figure settings.</p>` },

  { id: 'fill', title: 'Filling shapes', html: `
<ul>
<li><b>Polygon</b> draws the edges and fills the inside in one go. Untick <b>Fill it</b> in the strip for edges only.</li>
<li><b>Fill</b> fills without drawing edges: click inside a circle, or click the corners of any region and finish on the first one.</li>
<li>Select a circle or an angle mark and choose a colour under <b>Inside</b>.</li>
</ul>
<p><b>Strength</b> fades the colour towards white, which is how the pale fills in most geometry figures are made. <b>Opacity</b> makes the fill see-through; that needs PDF output when you compile. Fills are drawn underneath all lines. Where two fills overlap, use <b>Bring to front</b> and <b>Send to back</b>.</p>` },

  { id: 'text', title: 'Labels, text and fonts', html: `
<h3>Lengths and other labels on a segment</h3>
<p>Select the segment and type in <b>Label</b>: <code>5</code>, <code>x</code>, <code>\\sqrt{3}</code>. Or press <b>Length</b> to show the measured length, kept up to date. Choose which side it sits on, or <b>On the line</b> for a label in a white box across the segment. You can also drag the label.</p>
<h3>Square roots, fractions, Greek letters: the maths keys</h3>
<p>Click in any label, name or text box and a pad of keys opens next to it. Press a key and it types into the box; the drawing and the code change at once.</p>
<table><tr><th>To get</th><th>Do this</th></tr>
<tr><td>&radic;3</td><td>Press the root key, type <code>3</code>.</td></tr>
<tr><td>3&radic;2</td><td>Type <code>3</code>, press the root key, type <code>2</code>.</td></tr>
<tr><td>A fraction</td><td>Press the fraction key, type the top, press <b>&rarr;</b> on the pad twice, type the bottom. Or type the top first, select it, and press the fraction key: the cursor lands in the bottom.</td></tr>
<tr><td>A root over something already typed</td><td>Select that part, then press the root key.</td></tr>
<tr><td>x&sup2;, 60&deg;, A&prime;, P&#8321;</td><td>The squared, degree, prime and subscript keys.</td></tr>
<tr><td>&alpha; &beta; &theta; &pi; &omega;</td><td>The two rows of Greek keys.</td></tr>
<tr><td>&ang; &#9651; &#8741; &perp; &cong; &sim;, a bar or arrow over AB</td><td>The row of geometry keys.</td></tr>
</table>
<p>The pad's <b>&larr;</b> and <b>&rarr;</b> move the cursor, which is how you step out of a root or a fraction on a phone. <b>Hide keys</b> puts the pad away; the small root button beside every box brings it back.</p>
<p>You can also just type. <code>sqrt(3)</code>, <code>\\sqrt{3}</code> and <code>&radic;3</code> all give the same root, and signs such as &pi;, &deg;, &theta;, &le; or &sup2; typed or pasted straight in are turned into proper LaTeX. On a Mac, <kbd>Option</kbd>+<kbd>V</kbd> types &radic; and <kbd>Option</kbd>+<kbd>P</kbd> types &pi;.</p>
<h3>Exact lengths: a radius of 2&radic;3</h3>
<p>The boxes for a radius, a set length, an angle and the x and y of a point take more than plain numbers. Type <code>sqrt(3)</code>, <code>2&radic;3</code>, <code>3/2</code>, <code>(1+sqrt(5))/2</code> or <code>pi/3</code>, or use the short pad that opens under the box. The box turns red while what you typed is not yet a number.</p>
<h3>Free text</h3>
<p>Pick <b>Text</b>, click, and type. Plain words stay as text. Anything that looks like maths is set as maths. To mix them, put the maths between dollar signs: <code>Area is $\\frac{1}{2}ab$</code>.</p>
<h3>Fonts</h3>
<p>Click empty space and look under <b>Text</b> in the figure settings. <b>Font</b> lists the common LaTeX choices: Computer Modern, Times (<code>mathptmx</code>, <code>newtx</code>), Utopia (<code>fourier</code>), Palatino (<code>mathpazo</code>, <code>newpx</code>), Kp-Fonts, Libertine, Charter, Garamond, Baskerville, Century Schoolbook, Euler, several sans-serif families and more. The code gets the matching <code>usepackage</code> lines. <b>Another package</b> at the bottom of the list lets you type any package name. <b>Extra LaTeX preamble</b> adds lines such as <code>\\usepackage{amssymb}</code>.</p>
<p>The canvas shows Computer Modern exactly and a close stand-in for the others; the compiled figure uses the real font. <b>Text size</b> sets the size of every label; a text object can have its own size.</p>` },

  { id: 'size', title: 'Figure size and overall look', html: `
<p>Click empty space to see the figure settings.</p>
<ul>
<li><b>Fit inside</b> writes <code>size(8cm);</code>. Asymptote scales the drawing to fit that square, while lines, dots and text keep their real size. So a bigger number gives a bigger figure with relatively finer lines.</li>
<li><b>Fixed scale</b> writes <code>unitsize(1cm);</code>: one grid unit is exactly that long on paper.</li>
</ul>
<p>The small grey note at the bottom of the canvas shows the size the compiled figure will have. Line thickness, point size, tick length, tick spacing and angle radius are sliders here too, all in bp.</p>
<p>The canvas is a true preview: line widths, dot sizes, dash lengths, tick marks and label positions follow Asymptote's own rules. One effect of that may surprise you. With <b>Fit inside</b>, pulling a point far out makes the labels and lines look bigger, because the whole drawing is being squeezed harder into the same 8 cm.</p>` },

  { id: 'code', title: 'The code: copy it, type in it, loops', html: `
<p>The code under the drawing is always complete and current.</p>
<ul>
<li><b>Copy code</b> copies it. <b>Download</b> saves it as a file.</li>
<li><b>.asy</b> is a plain Asymptote file. <b>LaTeX</b> wraps it in <code>\\begin{asy} ... \\end{asy}</code> for a document that loads the <code>asymptote</code> package. <b>AoPS</b> wraps it in <code>[asy] ... [/asy]</code> for the forum.</li>
<li>Click something in the drawing and its lines of code light up. Click a line of code and the thing it draws is selected.</li>
<li>Drag the top edge of the code box to resize it, or press <b>Taller</b>.</li>
</ul>
<h3>Typing in the code</h3>
<p>The code box is a text box. Click in it and type; the drawing follows as you go, and the label beside the title says <b>typing</b>.</p>
<table><tr><th>Type this</th><th>What happens</th></tr>
<tr><td>Change the numbers in <code>pair A = (0, 0);</code></td><td>Point A moves. <code>sqrt(3)</code>, <code>3/2</code> and <code>pi/3</code> are fine.</td></tr>
<tr><td>Change <code>pair A</code> to <code>pair P</code></td><td>The point is renamed everywhere.</td></tr>
<tr><td>Add <code>red+linewidth(1.2)+dashed</code>, <code>Arrow</code> to a <code>draw</code> line</td><td>That line is restyled.</td></tr>
<tr><td>A new line: <code>pair D = (2, 3);</code> <code>draw(A--D);</code> <code>draw(circle(A, 2));</code> <code>dot("$D$", D, N);</code> <code>label("$x$", (1, 1));</code> <code>fill(A--B--C--cycle, lightblue);</code></td><td>A new point, line, circle, name, text or fill that you can then drag and restyle like anything drawn by hand.</td></tr>
<tr><td>Delete a line</td><td>The thing it draws is removed.</td></tr>
<tr><td>Paste a whole short program</td><td>It is turned into a drawing.</td></tr>
</table>
<p>Click away (or press <kbd>Ctrl</kbd>+<kbd>Enter</kbd>) when you are done and the code is written out neatly again. One <b>Undo</b> takes back everything you typed. If a line cannot be read, a note under the box says which line and why.</p>
<h3>Loops and your own code</h3>
<p>Anything beyond single shapes is kept exactly as you typed it, in a part at the end headed <code>// your own code</code>, and drawn in the preview by a small reader built into the page. That covers:</p>
<ul>
<li><code>for</code> and <code>while</code> loops, <code>if</code> and <code>else</code>, your own functions.</li>
<li>Variables of type <code>real</code>, <code>int</code>, <code>pair</code>, <code>path</code>, <code>pen</code>, <code>string</code>, and lists such as <code>pair[] P = {A, B, C};</code>.</li>
<li><code>draw</code>, <code>dot</code>, <code>label</code>, <code>fill</code>, <code>filldraw</code> with pens, arrows and tick marks; <code>circle</code>, <code>arc</code>, <code>box</code>, <code>polygon</code>, <code>graph</code>; <code>shift</code>, <code>scale</code>, <code>rotate</code>, <code>reflect</code>; <code>dir</code>, <code>midpoint</code>, <code>extension</code>, <code>intersectionpoint</code>, <code>foot</code>, <code>circumcenter</code>, <code>incenter</code> and the usual maths functions.</li>
</ul>
<p>The points of the drawing are there by name, so a loop can use <code>A</code> and <code>B</code>, and it moves with them when you drag. For example:</p>
<pre>for (int i = 0; i &lt;= 4; ++i) {
  draw((i, 0)--(i, 4), gray);
  draw((0, i)--(4, i), gray);
}</pre>
<p>Write <code>++i</code>, not <code>i++</code>: Asymptote has no <code>i++</code>. Curved paths made with <code>..</code>, axes, <code>clip</code> and 3D are kept in your code but not shown here; a grey note says so. The preview's reader is a helper, not Asymptote itself, so compile the code for the final word.</p>
<p>Under <b>Code</b> in the figure settings you can choose how many decimals are written, switch the comments off and add x and y axes.</p>
<p>To compile a file: <code>asy -f pdf figure.asy</code>. The code needs only what ships with Asymptote: <code>markers</code> for ticks and angle marks, <code>graph</code> for graphs and axes.</p>` },

  { id: 'graphs', title: 'Graphs and axes', html: `
<p>Pick <b>Graph</b>, type a formula in x such as <code>x^2/4 - 1</code> or <code>2sin(x)</code>, set the range, and press <b>Add graph</b>. Use <code>^</code> for powers; <code>sin cos tan sqrt abs exp log</code> are understood, and so are <code>pi</code> and <code>e</code>. Points placed on the curve stay on it.</p>
<p>For coordinate axes with numbered ticks, tick <b>Draw x and y axes</b> under Code in the figure settings and set how far they run.</p>` },

  { id: 'files', title: 'Saving your work', html: `
<p>Your drawing is kept in this browser as you work and is still here when you come back. <b>Save</b> writes it to a file, <b>Open</b> reads one back (or accepts the pasted text), and <b>New</b> clears the canvas. Clearing can be undone.</p>
<p>The saved file is the drawing itself, so you can carry on editing later. The Asymptote code is a separate thing: copy or download it from the code panel.</p>` },

  { id: 'keys', title: 'Keyboard shortcuts', html: `
<table><tr><th>Key</th><th>Does</th><th>Key</th><th>Does</th></tr>
<tr><td><kbd>V</kbd></td><td>Move</td><td><kbd>M</kbd></td><td>Midpoint</td></tr>
<tr><td><kbd>P</kbd></td><td>Point</td><td><kbd>I</kbd></td><td>Meet (intersection)</td></tr>
<tr><td><kbd>S</kbd></td><td>Segment</td><td><kbd>A</kbd></td><td>Angle</td></tr>
<tr><td><kbd>L</kbd></td><td>Line</td><td><kbd>K</kbd></td><td>Ticks</td></tr>
<tr><td><kbd>G</kbd></td><td>Polygon</td><td><kbd>F</kbd></td><td>Fill</td></tr>
<tr><td><kbd>C</kbd></td><td>Circle</td><td><kbd>T</kbd></td><td>Text</td></tr>
<tr><td><kbd>R</kbd></td><td>Circle with radius</td><td><kbd>3</kbd></td><td>Circle through 3 points</td></tr>
<tr><td><kbd>Esc</kbd></td><td>Cancel, then back to Move</td><td><kbd>Enter</kbd></td><td>Close a polygon</td></tr>
<tr><td><kbd>Delete</kbd></td><td>Delete the selection</td><td>Arrow keys</td><td>Nudge the selection (<kbd>Shift</kbd> for bigger steps)</td></tr>
<tr><td><kbd>Ctrl</kbd>+<kbd>Z</kbd></td><td>Undo</td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd></td><td>Redo</td></tr>
<tr><td><kbd>Ctrl</kbd>+<kbd>A</kbd></td><td>Select everything</td><td><kbd>Ctrl</kbd>+<kbd>S</kbd></td><td>Save the drawing</td></tr>
<tr><td><kbd>Ctrl</kbd>+<kbd>D</kbd></td><td>Duplicate the selection</td><td><kbd>Ctrl</kbd>+<kbd>C</kbd> <kbd>X</kbd> <kbd>V</kbd></td><td>Copy, cut, paste</td></tr>
<tr><td><kbd>+</kbd> <kbd>&minus;</kbd></td><td>Zoom</td><td><kbd>0</kbd></td><td>Fit in view</td></tr>
<tr><td><kbd>Space</kbd> + drag</td><td>Move the view with any tool</td><td><kbd>Alt</kbd> + drag</td><td>Ignore snapping</td></tr>
</table>` },

  { id: 'touch', title: 'On a phone or tablet', html: `
<p>Everything works with a finger. Tap where you would click. Drag with one finger to move things, two fingers to move or zoom the view. The tools run along the top; swipe the row sideways to see them all. <b>Style</b> and <b>Code</b> at the bottom of the screen open the two panels, and <b>Draw</b> closes them.</p>
<p>To select several things, pick Move and tick <b>Select several</b>. To finish a polygon, tap the first corner again or use <b>Close shape</b> in the strip.</p>` },

  { id: 'github', title: 'Putting AsyPad on GitHub', html: `
<p>AsyPad is one file, <code>index.html</code>, with no build step and no server.</p>
<ol>
<li>Create a public repository on GitHub, for example <code>asypad</code>.</li>
<li>Add <code>index.html</code> to it: <b>Add file</b>, <b>Upload files</b>, then commit.</li>
<li>Open the repository's <b>Settings</b>, then <b>Pages</b> in the sidebar.</li>
<li>Under <b>Build and deployment</b>, set <b>Source</b> to <b>Deploy from a branch</b>, choose the <code>main</code> branch and the <code>/ (root)</code> folder, and press <b>Save</b>.</li>
<li>Shortly afterwards the page is live at <code>https://your-name.github.io/asypad/</code>.</li>
</ol>
<p>It also runs as it is on Vercel or Netlify, or straight from your disk by opening the file in a browser. The page loads two things from the web, the interface font and KaTeX for the labels; without a connection it still works with plainer lettering.</p>
<p><b>Ask how</b> answers from a built-in list wherever the page runs. When the page is opened inside Claude it can pass your question to Claude instead.</p>` },

  { id: 'limits', title: 'What to know', html: `
<ul>
<li>Intersections are taken with the whole line, not only the part drawn, so a point where two lines meet stays defined when you shorten them.</li>
<li>When something cannot exist in the current position, such as an intersection of two circles that have moved apart, it disappears from the drawing and the code and comes back when it can.</li>
<li>Labels and marks follow Asymptote's sizes closely, but the preview is not a TeX engine. Check unusual formulas in the compiled figure.</li>
<li>Fonts other than Computer Modern are shown with a similar-looking stand-in.</li>
<li>Your own code is drawn by a small reader built into the page. It covers loops, variables, functions and the common drawing commands, but not all of Asymptote: curved <code>..</code> paths, axes and 3D are kept in the code without being shown.</li>
</ul>` }
];

/* Built-in answers. q is the question as a heading, k the extra words that should find it. */
var HELP = [
  { q: 'Type in the code and have the drawing change', k: 'edit type change write code text box asymptote directly by hand coordinates update live two way retype modify', go: 'guide', sec: 'code',
    a: '<p>Click in the code box under the drawing and type. The drawing follows straight away.</p><ol><li>Change the numbers in a <code>pair A = (0, 0);</code> line to move a point.</li><li>Add a pen to a <code>draw</code> line, such as <code>draw(A--B, red+dashed);</code>.</li><li>Add new lines: <code>pair D = (2, 3);</code>, <code>draw(A--D);</code>, <code>draw(circle(A, 2));</code>, <code>dot("$D$", D, N);</code>.</li><li>Delete a line to remove what it draws.</li></ol><p>Click away when done. One Undo takes it all back. A note under the box names any line that could not be read.</p>' },
  { q: 'Use a for loop or my own functions', k: 'loop loops for while repeat grid many dots lines program function own variable array if else code iterate', go: 'guide', sec: 'code',
    a: '<p>Type the loop into the code box, for example:</p><pre>for (int i = 0; i &lt; 5; ++i) dot((i, 0), red);</pre><p>It is drawn at once and kept word for word at the end of the code, under <code>// your own code</code>. Loops can use the points of the drawing by name (<code>A</code>, <code>B</code>) and move with them. <code>while</code>, <code>if</code>, variables, lists and your own functions work too. Write <code>++i</code>, not <code>i++</code>.</p>' },
  { q: 'Copy or duplicate a shape', k: 'copy duplicate clone paste repeat another same again second twice rectangle triangle shape figure ctrl c v d cut', tool: 'move',
    a: '<ol><li>Pick <b>Move</b> and double-click one line of the shape. The whole shape is selected.</li><li>Press <b>Duplicate</b> in the panel (or <kbd>Ctrl</kbd>+<kbd>D</kbd>).</li><li>The copy appears beside the original, already selected. Drag it where you want it.</li></ol><p>To copy only part of a figure, select just those pieces first: Shift-click them, or tick <b>Select several</b> and drag a box round them. <kbd>Ctrl</kbd>+<kbd>C</kbd> then <kbd>Ctrl</kbd>+<kbd>V</kbd> also works, and pastes into a new drawing too.</p>' },
  { q: 'Select a whole shape at once', k: 'select whole entire all shape figure group together box marquee drag image easier pick everything rectangle', tool: 'move',
    a: '<p>Three ways, all with the <b>Move</b> tool:</p><ol><li><b>Double-click</b> one of its lines. Everything joined to that line is selected.</li><li>Select one piece and press <b>Select whole shape</b> in the panel.</li><li>Tick <b>Select several</b> above the drawing and drag a box round what you want.</li></ol><p>Then drag any selected piece to move them all, or restyle, duplicate or delete them together.</p>' },
  { q: 'Change a name, label or text', k: 'edit change text label name rename words retype fix typo wording double click', tool: 'move',
    a: '<p><b>Double-click</b> the name, label or text on the drawing and type; press Enter when done. The same boxes are in the panel on the right whenever the thing is selected.</p>' },
  { q: 'Make the code box bigger or smaller', k: 'code box panel size resize bigger smaller taller shorter height drag enlarge', go: 'guide', sec: 'code',
    a: '<p>Drag the top edge of the code box up or down (there is a small bar in the middle of the edge). Double-click the edge to put it back. <b>Taller</b> jumps to a large size in one click.</p>' },
  { q: 'Type a square root, fraction or power in a label', k: 'sqrt square root roots radical surd cube fraction over power exponent squared subscript keyboard keys keypad pad maths math symbols type label write', go: 'guide', sec: 'text',
    a: '<ol><li>Select the segment, angle, point or text and click in its <b>Label</b>, <b>Name</b> or <b>Text</b> box. A pad of maths keys opens beside it.</li><li>Press the root key and type what goes under it. For 3&radic;2 type <code>3</code> first.</li><li>For a fraction press the fraction key, type the top, press <b>&rarr;</b> on the pad twice, type the bottom.</li><li>To put a root or a fraction round something already typed, select it first and then press the key.</li></ol><p>No pad? Press the small root button at the right of the box. You can also type <code>sqrt(3)</code> or <code>&radic;3</code> yourself.</p>' },
  { q: 'Type Greek letters, a degree sign or geometry signs', k: 'greek letter letters write alpha beta gamma theta pi omega phi degree degrees sign symbol symbols angle triangle parallel perpendicular congruent similar bar overline arc vector prime keyboard keys', go: 'guide', sec: 'text',
    a: '<p>Click in the label box. The pad that opens has a row of signs (&middot; &times; &divide; &plusmn; &le; &ge; &ne; &asymp; &infin;), a row for geometry (&ang; &#9651; &#8741; &perp; &cong; &sim;, and a bar, hat or arrow over letters) and two rows of Greek letters. The degree key is in the top row: type <code>60</code>, then press it.</p><p>Signs typed or pasted straight in, such as &theta;, &pi; or &deg;, work too.</p>' },
  { q: 'Give a length, radius or coordinate an exact value like root 3', k: 'exact value length radius coordinate sqrt root pi fraction expression number box 2sqrt3 irrational golden', go: 'guide', sec: 'text',
    a: '<p>The boxes for a radius, a set length, an angle and the x and y of a point take <code>sqrt(3)</code>, <code>2&radic;3</code>, <code>3/2</code> or <code>pi/3</code> as well as plain numbers. A short pad with &radic;, &pi;, brackets and + &minus; &times; &divide; opens under the box.</p><ol><li>For a circle: pick <b>Radius</b>, type the radius in the strip above the drawing, click the centre.</li><li>For a segment: pick <b>Set length</b>, type the length, click the start and then the direction.</li><li>For a point: select it and type in its <b>x</b> and <b>y</b> boxes.</li></ol>' },
  { q: 'Join two points with a segment', k: 'segment line connect join draw between two points side', tool: 'segment',
    a: '<ol><li>Pick <b>Segment</b>.</li><li>Click one end, then the other. Clicking an existing point uses it; clicking empty space makes a new point.</li></ol><p>You can also press on the first point, drag, and let go on the second.</p>' },
  { q: 'Make a line longer, or cut it off where I want', k: 'extend cut trim shorten longer line past beyond stop end ray top bottom handle diamond cutoff crop', tool: 'line',
    a: '<ol><li>Pick <b>Move</b> and click the segment or line.</li><li>Drag one of the two small diamonds just past its ends: outwards to extend, inwards to cut.</li><li>The end catches where the line crosses anything else. Let go there and it stays attached to that crossing.</li></ol><p>The panel has the same thing as buttons and sliders under <b>Where it starts and stops</b>, including <b>To the edges</b>. The <b>Line</b> tool draws a line that already runs past both points.</p>' },
  { q: 'Stop a line exactly at a circle or another line', k: 'cut line at circle intersection stop end attach chord clip crossing', tool: 'move',
    a: '<ol><li>Select the line with <b>Move</b>.</li><li>Drag the diamond at its end towards the place where it crosses the circle.</li><li>It jumps onto the crossing. Let go. The diamond turns solid: the end now follows that crossing.</li></ol>' },
  { q: 'Draw a circle', k: 'circle center centre point through round', tool: 'circle',
    a: '<ol><li>Pick <b>Circle</b>.</li><li>Click the centre, then a point the circle passes through. Or press on the centre and drag.</li></ol>' },
  { q: 'Draw a circle with an exact radius', k: 'circle radius certain given exact size number fixed', tool: 'circleR',
    a: '<ol><li>Pick <b>Radius</b> in the Circles group.</li><li>Type the radius in the strip above the drawing.</li><li>Click where the centre goes.</li></ol><p>Select the circle later to change its radius in the panel.</p>' },
  { q: 'Draw the circle through three points (circumcircle)', k: 'circumcircle circumscribed three points triangle circle through', tool: 'circle3',
    a: '<ol><li>Pick <b>3 points</b>.</li><li>Click the three points.</li></ol><p>To get its centre, select the circle and press <b>Mark the centre</b>.</p>' },
  { q: 'Draw an incircle or an excircle', k: 'incircle inscribed excircle escribed triangle inside incenter', tool: 'incircle',
    a: '<ol><li>Pick <b>Incircle</b>.</li><li>For an excircle, switch the strip to <b>Excircle</b>; the first corner you click is the one opposite it.</li><li>Click the three corners of the triangle.</li></ol><p>The centre is marked for you unless you untick <b>Mark its centre</b>.</p>' },
  { q: 'Draw a circle tangent to other things', k: 'circle tangent to two lines and a circle, circle tangent to three lines, circle tangent to two circles, circle touching stuff, apollonius mixtilinear inscribed in an angle', tool: 'tancircle',
    a: '<ol><li>Pick <b>Tangent circle</b>.</li><li>Click three things it should touch: any mix of lines, circles and points.</li><li>If there are several answers they appear dashed. Click the one you want.</li></ol><p>Wrong one? Select the circle and press <b>Try the next answer</b>. If you already know the centre, use <b>Circle</b> with the strip set to <b>Touching a line or circle</b>.</p>' },
  { q: 'Draw the tangent line at a point on a circle', k: 'tangent line at point on circle touching', tool: 'tangent',
    a: '<ol><li>Make sure the point is on the circle: use <b>Point</b> and click the circle itself.</li><li>Pick <b>Tangents</b>.</li><li>Click that point, then the circle.</li></ol><p>Drag the diamonds at the ends of the tangent to set how long it is.</p>' },
  { q: 'Draw the tangents from a point to a circle', k: 'tangent lines from external outside point to circle two tangents', tool: 'tangent',
    a: '<ol><li>Pick <b>Tangents</b>.</li><li>Click the point, then the circle.</li></ol><p>Both tangents appear, with the two points where they touch.</p>' },
  { q: 'Draw a line tangent to two circles', k: 'common tangent two circles multiple both external internal outer inner belt', tool: 'tangent',
    a: '<ol><li>Pick <b>Tangents</b>.</li><li>Click one circle, then the other.</li><li>Up to four dashed lines appear. Click each one you want, or press <b>Keep all</b>.</li><li>Press <b>Done</b>.</li></ol>' },
  { q: 'Draw a segment of an exact length', k: 'segment length 5, segment of certain length, line of given length, lengths of certain length, exact fixed distance long set units', tool: 'fixedlen',
    a: '<ol><li>Pick <b>Set length</b>.</li><li>Type the length in the strip.</li><li>Click where it starts, then click roughly where it should point.</li></ol><p>You can swing the far end round afterwards; the length does not change. To change the length, select the far point.</p>' },
  { q: 'Copy a length with a compass', k: 'compass copy length radius equal same distance transfer', tool: 'compass',
    a: '<ol><li>Pick <b>Compass</b>.</li><li>Click the two points whose distance you want.</li><li>Click the new centre.</li></ol><p>You get a circle with that radius. Put a point on it for a segment of the same length.</p>' },
  { q: 'Mark segments as equal with tick marks', k: 'tick ticks equal length congruent hash mark marks same dash little lines double', tool: 'ticks',
    a: '<ol><li>Pick <b>Ticks</b>.</li><li>Choose one, two or three ticks in the strip.</li><li>Click every segment that should carry them. Click one again to clear it.</li></ol><p>Or select a segment and use <b>Ticks</b> in the panel. There you can also change the mark to a cross, ring or wave and slide it along the segment.</p>' },
  { q: 'Show that lines are parallel with arrow marks', k: 'parallel arrow marks arrows middle chevron direction', tool: 'move',
    a: '<ol><li>Select the segment with <b>Move</b>.</li><li>Under <b>Arrow</b> choose the middle one.</li><li>Pick one, two or three arrows, and <b>Open</b> for the usual plain head.</li></ol><p>To draw a parallel line in the first place, use the <b>Parallel</b> tool.</p>' },
  { q: 'Mark an angle', k: 'angle mark with tick, angle arc, draw angle easily, degrees measure alpha beta theta', tool: 'angle',
    a: '<ol><li>Pick <b>Angle</b>.</li><li>Click a point on one arm, the corner, then a point on the other arm.</li></ol><p>Select the mark to choose one to three arcs, add ticks, change the radius or colour, fill it, or give it a label. <b>Measure</b> shows the degrees.</p>' },
  { q: 'Show that two angles are equal', k: 'equal angles same tick arc double mark congruent', tool: 'angle',
    a: '<ol><li>Mark both angles with the <b>Angle</b> tool.</li><li>Select both marks (hold Shift, or tick <b>Select several</b>).</li><li>Give them the same number of arcs or ticks, and the same colour.</li></ol>' },
  { q: 'Mark a right angle', k: 'right angle square 90 perpendicular mark corner box', tool: 'angle',
    a: '<ol><li>Pick <b>Angle</b> and click a point on one arm, the corner, and a point on the other arm.</li><li>If the angle is exactly 90 degrees it is drawn as a square.</li></ol><p>Select the mark and use <b>Right angle</b> to force a square or an arc.</p>' },
  { q: 'Change the colour of something', k: 'color colour red blue green paint palette pick custom hex any', tool: 'move',
    a: '<ol><li>Click it with <b>Move</b>.</li><li>Click a balloon under <b>Colour</b>.</li></ol><p><b>More colours</b> opens the full Asymptote list and a picker for any colour. Select several things first to colour them together.</p>' },
  { q: 'Make a line thicker or thinner', k: 'thick thin thickness width linewidth bold heavy stroke weight', tool: 'move',
    a: '<ol><li>Click the line with <b>Move</b>.</li><li>Drag <b>Thickness</b>.</li></ol><p>To change every line at once, click empty space and drag <b>Line thickness</b> in the figure settings.</p>', go: 'figure' },
  { q: 'Make a line or circle dashed or dotted', k: 'dash dashed dot dotted style broken line circle', tool: 'move',
    a: '<ol><li>Click it with <b>Move</b>.</li><li>Under <b>Style</b> choose dashed, dotted, dash and dot, or long dashes.</li></ol><p><b>Dash length</b> and <b>Gap</b> change the pattern.</p>' },
  { q: 'Choose exactly how many dashes or dots', k: 'number count how many dashes dots exact circle dashed dotted 20 24 12', tool: 'move',
    a: '<ol><li>Select the line or circle and give it a dashed or dotted <b>Style</b>.</li><li>Type the number into <b>How many</b>.</li></ol><p>Leave it empty to let Asymptote space them. An exact count is written as a short loop in the code, so it stays right at any figure size.</p>' },
  { q: 'Fill a triangle, region or circle', k: 'fill shade color inside region area triangle polygon circle background', tool: 'fill',
    a: '<ol><li>Pick <b>Fill</b>.</li><li>Click inside a circle to fill it. For any other region, click its corners in order and finish on the first one.</li></ol><p>The <b>Polygon</b> tool draws and fills in one go. Select a fill to change its colour, <b>Strength</b> (how pale it is) and <b>Opacity</b>.</p>' },
  { q: 'Make a fill paler, darker or see-through', k: 'light pale tint faint strength opacity transparent darker lighter fill', tool: 'move',
    a: '<ol><li>Click the fill with <b>Move</b>.</li><li><b>Strength</b> fades the colour towards white. <b>Opacity</b> makes it see-through.</li></ol>' },
  { q: 'Name or rename a point', k: 'label vertex names, vertex label, name rename letter point call subscript prime', tool: 'move',
    a: '<ol><li>Double-click the point, or select it.</li><li>Type in <b>Name</b>.</li></ol><p>Use <code>P\'</code> for a prime, <code>O_1</code> for a subscript, <code>\\omega</code> for Greek. Points are named A, B, C automatically as you draw.</p>' },
  { q: 'Move a name so it is not on top of a line', k: 'move label name position overlap direction place drag text', tool: 'move',
    a: '<ol><li>Pick <b>Move</b>.</li><li>Drag the name itself to where you want it.</li></ol><p>Or select the point and use the arrow buttons under <b>Position</b>. <b>Auto</b> lets AsyPad choose again.</p>' },
  { q: 'Hide a point\'s name or its dot', k: 'hide name label remove no dot invisible point unlabeled', tool: 'move',
    a: '<ol><li>Select the point.</li><li>Untick <b>Show the name</b> to drop the label. Under <b>Dot</b>, choose <b>none</b> to drop the dot and keep the name.</li></ol>' },
  { q: 'Write a length or a letter on a segment', k: 'label segment length side number write text measure value x', tool: 'move',
    a: '<ol><li>Select the segment.</li><li>Type in <b>Label</b>, or press <b>Length</b> for the measured length.</li><li>Choose a side, or <b>On the line</b>.</li></ol><p>You can drag the label too.</p>' },
  { q: 'Add text anywhere', k: 'text write words caption title note free label math formula', tool: 'text',
    a: '<ol><li>Pick <b>Text</b>.</li><li>Click where it goes and type.</li></ol><p>Plain words stay as text; anything else is set as maths. Mix them with dollar signs: <code>Area is $\\frac{1}{2}ab$</code>.</p>' },
  { q: 'Change the font', k: 'font fonts typeface times palatino mathptmx fourier package latex lettering', go: 'figure',
    a: '<ol><li>Click empty space so nothing is selected.</li><li>Under <b>Text</b>, choose a <b>Font</b>.</li></ol><p>The list has Times (mathptmx, newtx), Utopia (fourier), Palatino, Libertine, Charter, Garamond, Euler, sans-serif families and more. <b>Another package</b> at the end lets you type any package name. The code gets the matching <code>usepackage</code> lines.</p>' },
  { q: 'Make the text bigger or smaller', k: 'font size text bigger smaller label size letters points pt', go: 'figure',
    a: '<ol><li>Click empty space so nothing is selected.</li><li>Drag <b>Text size</b>.</li></ol><p>A text object can also have its own size in its panel.</p>' },
  { q: 'Change the size of the whole figure', k: 'figure size bigger smaller scale width 8cm unitsize whole picture resize', go: 'figure',
    a: '<ol><li>Click empty space so nothing is selected.</li><li>Under <b>Size</b>, type the number of centimetres.</li></ol><p><b>Fit inside</b> writes <code>size(8cm)</code>. <b>Fixed scale</b> writes <code>unitsize(1cm)</code>.</p>' },
  { q: 'Make the dots bigger, smaller or hollow', k: 'point dot size bigger smaller hollow open circle filled', go: 'figure',
    a: '<p>For every point: click empty space and drag <b>Point size</b>.</p><p>For one point: select it and use <b>Shape</b> and <b>Size</b> under Dot.</p>' },
  { q: 'Get the Asymptote code', k: 'code copy export asymptote asy output paste get download file', tool: 'move',
    a: '<p>It is under the drawing, always up to date. Press <b>Copy code</b>, or <b>Download</b>.</p><p>Choose <b>.asy</b> for a plain file, <b>LaTeX</b> for <code>\\begin{asy}...\\end{asy}</code>, or <b>AoPS</b> for <code>[asy]...[/asy]</code>.</p>', go: 'guide', sec: 'code' },
  { q: 'See which line of code draws what', k: 'which line code highlight find corresponds matching object', tool: 'move',
    a: '<p>Click something in the drawing and its lines of code light up. Click a line of code and the thing it draws is selected.</p>' },
  { q: 'Find a midpoint', k: 'midpoint middle half center of segment', tool: 'midpoint',
    a: '<ol><li>Pick <b>Midpoint</b>.</li><li>Click a segment, or click two points.</li></ol>' },
  { q: 'Mark where two things cross', k: 'intersection intersect meet cross crossing point lines circles', tool: 'point',
    a: '<p>Pick <b>Point</b> and click the crossing. A small cross shows when you are on it.</p><p>Or pick <b>Meet</b> and click the two lines or circles to mark every place they meet.</p>' },
  { q: 'Drop a perpendicular (an altitude)', k: 'perpendicular altitude height foot right angle drop normal', tool: 'perp',
    a: '<ol><li>Pick <b>Perpendicular</b>.</li><li>Click the point and the line, in either order.</li></ol><p>You get the foot and the segment to it. If the point is on the line you get the perpendicular line through it.</p>' },
  { q: 'Draw a parallel line', k: 'parallel line through point same direction', tool: 'parallel',
    a: '<ol><li>Pick <b>Parallel</b>.</li><li>Click the point it should pass through and the line it should match.</li></ol>' },
  { q: 'Bisect an angle', k: 'angle bisector bisect half angle', tool: 'bisector',
    a: '<ol><li>Pick <b>Bisector</b>.</li><li>Click a point on one arm, the corner, then a point on the other arm.</li></ol>' },
  { q: 'Draw a perpendicular bisector', k: 'perpendicular bisector segment mediator middle', tool: 'pbis',
    a: '<ol><li>Pick <b>Perp. bisector</b>.</li><li>Click a segment, or two points.</li></ol>' },
  { q: 'Reflect or rotate a point', k: 'reflect mirror reflection rotate rotation turn symmetric image flip degrees 60', tool: 'reflect',
    a: '<p><b>Reflect:</b> click the point, then a mirror line or a centre point.</p><p><b>Rotate:</b> type the angle in the strip, click the point, then the centre. Positive angles turn anticlockwise.</p>' },
  { q: 'Mark the incentre, circumcentre, centroid or orthocentre', k: 'incenter incentre circumcenter circumcentre centroid orthocenter orthocentre triangle center centre', tool: 'tricenter',
    a: '<ol><li>Pick <b>Centre</b>.</li><li>Choose which centre in the strip.</li><li>Click the three corners.</li></ol>' },
  { q: 'Draw an arc or a semicircle', k: 'arc semicircle half circle part sector curve', tool: 'arc',
    a: '<ol><li>Pick <b>Arc</b>.</li><li>Click the centre, the point where it starts, then the direction where it ends.</li></ol><p>Arcs run anticlockwise. For a semicircle, use the midpoint of the diameter as the centre.</p>' },
  { q: 'Plot a function or add axes', k: 'graph function plot curve parabola axes axis coordinate x y sine', tool: 'graph',
    a: '<p><b>Graph:</b> pick the tool, type a formula such as <code>x^2/4 - 1</code>, set the range, press <b>Add graph</b>.</p><p><b>Axes:</b> click empty space and tick <b>Draw x and y axes</b> under Code.</p>' },
  { q: 'Undo a mistake or delete something', k: 'undo redo delete remove erase mistake back wrong', tool: 'move',
    a: '<p><b>Undo</b> and <b>Redo</b> are at the top right (Ctrl+Z, Ctrl+Shift+Z).</p><p>To delete, select the thing and press Delete, or use the button at the bottom of its panel.</p>' },
  { q: 'Keep a helper line but leave it out of the figure', k: 'hide hidden helper construction line invisible auxiliary not in code', tool: 'move',
    a: '<ol><li>Select the helper.</li><li>Press <b>Hide from figure</b>.</li></ol><p>It stays on the canvas as a faint dotted line you can still click, and it is left out of the code.</p>' },
  { q: 'Move around and zoom', k: 'zoom pan move view scroll drag canvas fit bigger closer', tool: 'move',
    a: '<p>Drag empty space to move the view. Zoom with the mouse wheel, a pinch, or the + and &minus; buttons. <b>Fit</b> shows everything.</p>' },
  { q: 'Select and restyle several things at once', k: 'select multiple several many all together group at once', tool: 'move',
    a: '<ol><li>Pick <b>Move</b>.</li><li>Hold Shift and click each thing, or Shift-drag a box. On a touch screen tick <b>Select several</b>.</li><li>Change colour, thickness, style or ticks in the panel.</li></ol>' },
  { q: 'Put a point at exact coordinates', k: 'coordinates exact position x y grid snap precise place number', tool: 'move',
    a: '<ol><li>Select the point.</li><li>Type its <b>x</b> and <b>y</b> under Position.</li></ol><p><b>Snap</b> at the bottom of the canvas makes points land on the fine grid lines.</p>' },
  { q: 'Put one fill in front of another', k: 'front back order layer overlap behind above fill', tool: 'move',
    a: '<p>Select the fill and press <b>Bring to front</b> or <b>Send to back</b>.</p>' },
  { q: 'Save my drawing and open it later', k: 'save open file load keep later store new blank clear', tool: 'move',
    a: '<p>The drawing is kept in this browser automatically. <b>Save</b> in the top bar writes it to a file; <b>Open</b> reads one back. <b>New</b> clears the canvas.</p>' },
  { q: 'Use it on a phone or tablet', k: 'phone tablet ipad touch finger mobile screen', go: 'guide', sec: 'touch',
    a: '<p>Tap where you would click. One finger drags things; two fingers move and zoom the view. <b>Style</b> and <b>Code</b> at the bottom open the panels.</p>' },
  { q: 'Put AsyPad on GitHub', k: 'github pages deploy host publish website repository vercel upload online', go: 'guide', sec: 'github',
    a: '<ol><li>Create a public repository and upload <code>index.html</code>.</li><li>Open <b>Settings</b>, then <b>Pages</b>.</li><li>Set <b>Source</b> to <b>Deploy from a branch</b>, pick <code>main</code> and <code>/ (root)</code>, and save.</li></ol><p>The page is then live at <code>your-name.github.io/your-repository</code>.</p>' },
  { q: 'Add my own Asymptote code or LaTeX packages', k: 'custom own code extra asymptote lines preamble package usepackage add manual', go: 'figure',
    a: '<p>Type it straight into the code box under the drawing. Simple lines become things you can drag; loops and anything longer are kept as written under <code>// your own code</code> and drawn too. For LaTeX packages, click empty space and under <b>Text</b> open <b>Extra LaTeX preamble</b>, for lines such as <code>\\usepackage{amssymb}</code>.</p>', sec: 'code' },
  { q: 'Why do my labels change size when I move a point?', k: 'labels text grow shrink bigger smaller change size preview scale why lines thicker', go: 'guide', sec: 'size',
    a: '<p>With <b>Fit inside</b>, Asymptote squeezes the whole drawing into the size you chose, while text and lines keep their real size. Spread the drawing out and the text looks bigger next to it. The canvas shows exactly that. Choose <b>Fixed scale</b> in the figure settings if you would rather it stayed put.</p>' }
];
