# Lessons, quizzes and views on other websites

Use this when a teacher or a site owner wants ready views of the heart, lungs, spine, inner ear, eye or muscle, without writing a program.

```
atlas_lesson { title: "How the heart beats", ids: ["page:heart/look/chambers", "page:heart/move/beat", "page:heart/move/rhythm", "page:heart/practise/find"] }
```

The answer holds one link. The whole lesson is inside it, so it needs no account and no server. It also holds the code that shows each step on another website.

1. `atlas_search` with `kind: "page"` lists the views of the organ pages. Every organ has the parts look, cut, move, zoom and practise. Views under practise are quizzes that check the answer.
2. `atlas_get` on a page id gives its text, source, status and limits.
3. `atlas_lesson` accepts these ids and any other record with a view, such as `organ:gait` or a molecule. A lesson holds up to 50 views.
4. Open the lesson once before you hand it over. With your own copy of the atlas, put the `route` behind the address of that copy.

An address can carry its settings. `#/explore/heart/cut/probe?turn=20&tilt=-10` opens the cut at that angle, and `#/explore/spine/cut/compare?a=237&b=95&level=1` compares the lowest disc of two patients. Change a view in the browser and copy the address to get more.

- `?embed=1` before the `#` shows one view without menus. The line with the source, the license and the link back belongs to it. Do not cover it.
- No expert has reviewed a page unless it names the reviewer. Tell the person who will teach with it.
- The heart probe is no ultrasound, and the path beside the ECG is a drawing. Keep these words when you describe the lesson.
- This is education. It must not be used to read somebody's own scan or ECG.
