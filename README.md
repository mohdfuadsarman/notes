# Semester notes

Personal revision notes, published with GitHub Pages.

**🌐 Live site: https://mohdfuadsarman.github.io/notes/**

| Course | Link |
|---|---|
| Advanced Data Structures (MECS1023), Sem 3 | [Course home](https://mohdfuadsarman.github.io/notes/computer_science/sem_3/adv_data_structure/) · [Past-year paper](https://mohdfuadsarman.github.io/notes/computer_science/sem_3/adv_data_structure/past-year.html) · [Practice bank](https://mohdfuadsarman.github.io/notes/computer_science/sem_3/adv_data_structure/practice-bank.html) · [Cheat sheet](https://mohdfuadsarman.github.io/notes/computer_science/sem_3/adv_data_structure/cheatsheet.html) |

## Structure

```
index.html                         ← home page (list of courses)
assets/style.css, site.js          ← shared look and behaviour
assets/trees.js                    ← tree engines + step-by-step animations
assets/visual.js                   ← growth charts + loop-shape visualiser
computer_science/sem_3/adv_data_structure/
    index.html                     ← course home
    basic-ds.html, complexity.html, np.html, tree-basics.html,
    bst.html, avl.html, splay.html, btree.html,
    past-year.html, practice-bank.html, cheatsheet.html
```

## Adding a new course

1. Copy a course folder's `index.html` and one topic page as a template.
2. Fix the relative paths to `assets/` (one `../` per folder level).
3. Add a card for it on the root `index.html`.

## Tree animations

Put this in any page that loads `assets/trees.js`:

```html
<div data-player data-type="avl" data-ops="insert 3 2 1"></div>
<div data-player data-type="btree" data-order="5" data-interactive></div>
<div class="tree" data-bin="8(4(3,5),10(-,15))"></div>
<div class="tree" data-btree="[3 6]([1 2],[4 5],[7 8])"></div>
```

Types: `bst`, `avl`, `splay`, `btree`. Ops: `insert`, `delete`, `search`, separated by `;`.
