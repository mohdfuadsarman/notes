/* =========================================================
   Tree engines + SVG renderer + step-by-step player
   BST, AVL, Splay, B-Tree. Every operation records "steps"
   (snapshots + a short caption) so the page can replay them.
   ========================================================= */
(function (global) {
  'use strict';

  // ---------- key helpers ----------
  function parseKey(t) {
    t = String(t).trim();
    return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : t;
  }
  function cmp(a, b) {
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
  }

  // ---------- binary nodes ----------
  function N(key) { return { key: key, left: null, right: null, h: 1 }; }
  function clone(n) {
    if (!n) return null;
    return { key: n.key, left: clone(n.left), right: clone(n.right), h: n.h };
  }
  function h(n) { return n ? n.h : 0; }
  function upd(n) { n.h = 1 + Math.max(h(n.left), h(n.right)); }
  function bf(n) { return h(n.left) - h(n.right); }
  function fixAll(n) { if (!n) return 0; n.h = 1 + Math.max(fixAll(n.left), fixAll(n.right)); return n.h; }
  function rotR(y) { var x = y.left; y.left = x.right; x.right = y; upd(y); upd(x); return x; }
  function rotL(x) { var y = x.right; x.right = y.left; y.left = x; upd(x); upd(y); return y; }

  // "62(61(54,-),78(68,89))"  ->  binary tree
  function parseBinary(s) {
    var i = 0; s = s.replace(/\s+/g, '');
    function node() {
      if (i >= s.length || s[i] === ',' || s[i] === ')') return null;
      if (s[i] === '-') { i++; return null; }
      var st = i; while (i < s.length && '(),'.indexOf(s[i]) < 0) i++;
      var n = N(parseKey(s.slice(st, i)));
      if (s[i] === '(') { i++; n.left = node(); if (s[i] === ',') { i++; n.right = node(); } i++; }
      return n;
    }
    var r = node(); fixAll(r); return r;
  }
  function binToString(n) {
    if (!n) return '-';
    if (!n.left && !n.right) return String(n.key);
    return n.key + '(' + binToString(n.left) + ',' + binToString(n.right) + ')';
  }

  // ---------- general trees (any number of children), static only ----------
  function parseGeneral(s) {
    var i = 0; s = s.replace(/\s+/g, '');
    function node() {
      var st = i; while (i < s.length && '(),'.indexOf(s[i]) < 0) i++;
      var n = { key: s.slice(st, i), ch: [] };
      if (s[i] === '(') { i++; for (;;) { n.ch.push(node()); if (s[i] === ',') { i++; continue; } i++; break; } }
      return n;
    }
    return node();
  }

  // ---------- base binary tree with step recording ----------
  function BinTree(root) { this.root = root || null; this.steps = []; this.showBF = false; this.delMode = 'successor'; }
  BinTree.prototype.snap = function (msg, hl, extra) {
    this.steps.push({ kind: 'bin', root: clone(this.root), msg: msg, hl: hl || [], showBF: this.showBF, extra: extra || null, quiz: this._quiz || null });
    this._quiz = null;
  };
  // ask(): attach a "predict the next step" question to the NEXT snapshot
  function ask(q, options, answer) {
    if (options.indexOf(answer) < 0) options = options.concat([answer]);
    this._quiz = { q: q, options: options, answer: answer };
  }
  BinTree.prototype.ask = ask;
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pickOptions(answer, pool, n) {
    var others = shuffle(pool.filter(function (x) { return String(x) !== String(answer); })).slice(0, n - 1);
    return shuffle(others.concat([answer]));
  }
  function allKeys(n, out) { out = out || []; if (n) { out.push(n.key); allKeys(n.left, out); allKeys(n.right, out); } return out; }
  // every empty child slot in the tree, e.g. "Left child of 13"
  function emptySpots(n, skip, out) {
    out = out || [];
    if (!n || n === skip) return out;
    if (!n.left) out.push('Left child of ' + n.key); else emptySpots(n.left, skip, out);
    if (!n.right) out.push('Right child of ' + n.key); else emptySpots(n.right, skip, out);
    return out;
  }
  BinTree.prototype.path = function (k) {
    var p = [], n = this.root;
    while (n) { p.push(n); var c = cmp(k, n.key); if (c === 0) break; n = c < 0 ? n.left : n.right; }
    return p;
  };
  BinTree.prototype.pathText = function (k, p) {
    var parts = [];
    for (var i = 0; i < p.length; i++) {
      var c = cmp(k, p[i].key);
      parts.push(c === 0 ? k + ' = ' + p[i].key + ' ✔' : k + (c < 0 ? ' < ' : ' > ') + p[i].key + (c < 0 ? ' → left' : ' → right'));
    }
    return parts.join(' · ');
  };
  BinTree.prototype.attach = function (parent, oldChild, newChild) {
    if (!parent) this.root = newChild;
    else if (parent.left === oldChild) parent.left = newChild;
    else parent.right = newChild;
  };
  BinTree.prototype.bstInsert = function (k) {
    var p = this.path(k);
    if (p.length && cmp(p[p.length - 1].key, k) === 0) return { dup: true, path: p };
    var n = N(k);
    if (!p.length) { this.root = n; return { node: n, path: [] }; }
    var par = p[p.length - 1];
    if (cmp(k, par.key) < 0) par.left = n; else par.right = n;
    return { node: n, path: p };
  };
  BinTree.prototype.search = function (k) {
    var p = this.path(k);
    var found = p.length && cmp(p[p.length - 1].key, k) === 0;
    this.snap((found ? 'Search ' + k + ': found. ' : 'Search ' + k + ': not found. ') + this.pathText(k, p) + (found ? '' : ' → empty spot.'), p.map(function (x) { return x.key; }));
    return { found: found, path: p };
  };
  // preorder / inorder / postorder, one step per visit
  BinTree.prototype.traverse = function (kind) {
    var self = this, out = [];
    var name = { preorder: 'Preorder (Node → Left → Right)', inorder: 'Inorder (Left → Node → Right)', postorder: 'Postorder (Left → Right → Node)' }[kind];
    if (!this.root) { this.snap('Empty tree → nothing to visit.', []); return; }
    this.snap(name + ': start at the root ' + this.root.key + '.', [], { cur: this.root.key });
    var everyKey = allKeys(this.root);
    function visit(n) {
      var left = everyKey.filter(function (k) { return out.indexOf(k) < 0; });
      if (left.length > 1) self.ask('Which node is visited next?', pickOptions(n.key, left, 4), n.key);
      out.push(n.key);
      self.snap('Visit ' + n.key + ' → output so far: ' + out.join(' '), out.slice(), { cur: n.key });
    }
    (function walk(n) {
      if (!n) return;
      if (kind === 'preorder') visit(n);
      walk(n.left);
      if (kind === 'inorder') visit(n);
      walk(n.right);
      if (kind === 'postorder') visit(n);
    })(this.root);
    this.snap(name + ' result: ' + out.join(' '), out.slice(), { result: true });
  };

  // physical BST delete. Returns {parentOfRemoved, path(nodes from root to parent)} or null.
  BinTree.prototype.bstDelete = function (k, opts) {
    opts = opts || {};
    var p = this.path(k);
    if (!p.length || cmp(p[p.length - 1].key, k) !== 0) return { notFound: true, path: p };
    var x = p[p.length - 1], par = p.length > 1 ? p[p.length - 2] : null;
    var hl = [k];
    if (x.left && x.right) {
      var usePred = this.delMode === 'predecessor';
      var stack = p.slice(); var r = usePred ? x.left : x.right; stack.push(r);
      while (usePred ? r.right : r.left) { r = usePred ? r.right : r.left; stack.push(r); }
      if (!opts.quiet) this.ask('Delete ' + k + ': which case is it?', ['Leaf (no children)', 'One child', 'Two children'], 'Two children');
      if (!opts.quiet) this.snap(k + ' has TWO children → replace it with its inorder ' + (usePred ? 'predecessor ' + r.key + ' (biggest key in the LEFT subtree).' : 'successor ' + r.key + ' (smallest key in the RIGHT subtree).'), [k, r.key]);
      x.key = r.key;
      stack.pop();
      var rp = stack[stack.length - 1];
      var child = r.left || r.right;
      if (rp.left === r) rp.left = child; else rp.right = child;
      if (!opts.quiet) this.snap('Copied ' + r.key + ' up, then removed the old ' + r.key + ' node' + (child ? ' (its child ' + child.key + ' moves up).' : ' (it was a leaf).'), [r.key]);
      return { parent: rp, path: stack, removedKey: k };
    }
    var c = x.left || x.right;
    if (!opts.quiet) this.ask('Delete ' + k + ': which case is it?', ['Leaf (no children)', 'One child', 'Two children'], c ? 'One child' : 'Leaf (no children)');
    if (!opts.quiet) this.snap(c ? k + ' has ONE child → its parent adopts the child ' + c.key + '.' : k + ' is a LEAF → just remove it.', hl);
    this.attach(par, x, c);
    p.pop();
    if (!opts.quiet) this.snap('Deleted ' + k + '.', c ? [c.key] : []);
    return { parent: par, path: p, removedKey: k };
  };

  // ---------- BST ----------
  function BST(root) { BinTree.call(this, root); }
  BST.prototype = Object.create(BinTree.prototype);
  BST.prototype.insert = function (k) {
    var r = this.bstInsert(k);
    if (r.dup) { this.snap(k + ' is already in the tree (no duplicates).', [k]); return; }
    if (!r.path.length) { this.snap('Tree was empty → ' + k + ' becomes the root.', [k]); return; }
    var par = r.path[r.path.length - 1];
    var spot = (par.left === r.node ? 'Left' : 'Right') + ' child of ' + par.key;
    this.ask('Insert ' + k + ': where does the new leaf go?', pickOptions(spot, emptySpots(this.root, r.node), 4), spot);
    this.snap('Insert ' + k + ': ' + this.pathText(k, r.path) + ' → new LEAF (' + (par.left === r.node ? 'left' : 'right') + ' child of ' + par.key + ').', r.path.map(function (x) { return x.key; }).concat([k]));
  };
  BST.prototype.remove = function (k) {
    var r = this.bstDelete(k);
    if (r.notFound) this.snap(k + ' is not in the tree.', r.path.map(function (x) { return x.key; }));
    else fixAll(this.root);
  };

  // ---------- AVL ----------
  function AVL(root) { BinTree.call(this, root); this.showBF = true; }
  AVL.prototype = Object.create(BinTree.prototype);
  AVL.prototype.rebalance = function (path) {
    // path: nodes from root down to the lowest node whose subtree changed
    for (var i = path.length - 1; i >= 0; i--) {
      var n = path[i], par = i > 0 ? path[i - 1] : null;
      upd(n);
      var b = bf(n);
      if (b > 1 || b < -1) {
        var heavyLeft = b > 1, c = heavyLeft ? n.left : n.right, cb = bf(c);
        var single = heavyLeft ? cb >= 0 : cb <= 0;
        var name = heavyLeft ? (single ? 'LL' : 'LR') : (single ? 'RR' : 'RL');
        var caseNo = { LL: 1, LR: 2, RL: 3, RR: 4 }[name];
        var why = 'Node ' + n.key + ' is UNBALANCED: BF = ' + h(n.left) + ' − ' + h(n.right) + ' = ' + (b > 0 ? '+' : '') + b + '. ' +
          'Heavy side: ' + (heavyLeft ? 'LEFT' : 'RIGHT') + ' child ' + c.key + ', which leans ' +
          (cb === 0 ? 'neither way' : (cb > 0 ? 'LEFT' : 'RIGHT')) + ' → ' + name + ' case (Case ' + caseNo + ') → ' +
          (single ? 'SINGLE rotation.' : 'DOUBLE rotation.');
        this.ask('Walk up checking balance factors. What happens at the first unbalanced node?', ['No rotation needed', 'LL → single right rotation', 'RR → single left rotation', 'LR → double rotation', 'RL → double rotation'],
          { LL: 'LL → single right rotation', RR: 'RR → single left rotation', LR: 'LR → double rotation', RL: 'RL → double rotation' }[name]);
        this.snap(why, [n.key, c.key], { bad: n.key });
        var newTop;
        if (single) {
          newTop = heavyLeft ? rotR(n) : rotL(n);
          this.attach(par, n, newTop);
          this.snap((heavyLeft ? 'Right' : 'Left') + '-rotate at ' + n.key + ' → ' + newTop.key + ' moves up. Balanced again.', [newTop.key, n.key]);
        } else {
          var g = heavyLeft ? c.right : c.left;
          if (heavyLeft) n.left = rotL(c); else n.right = rotR(c);
          upd(n);
          this.snap('Double rotation, step 1: ' + (heavyLeft ? 'left' : 'right') + '-rotate at ' + c.key + ' (turns the zig-zag into a straight line).', [g.key, c.key, n.key]);
          newTop = heavyLeft ? rotR(n) : rotL(n);
          this.attach(par, n, newTop);
          this.snap('Double rotation, step 2: ' + (heavyLeft ? 'right' : 'left') + '-rotate at ' + n.key + ' → ' + newTop.key + ' becomes the top of this subtree. Balanced again.', [newTop.key, c.key, n.key]);
        }
        path[i] = newTop;
      }
    }
  };
  AVL.prototype.insert = function (k) {
    var r = this.bstInsert(k);
    if (r.dup) { this.snap(k + ' is already in the tree (no duplicates).', [k]); return; }
    if (!r.path.length) { this.snap('Tree was empty → ' + k + ' becomes the root.', [k]); return; }
    var par = r.path[r.path.length - 1];
    var path = r.path.slice();
    for (var i = path.length - 1; i >= 0; i--) upd(path[i]);
    this.snap('Insert ' + k + ' like a normal BST: ' + this.pathText(k, r.path) + ' → leaf (' + (par.left === r.node ? 'left' : 'right') + ' child of ' + par.key + '). Now check balance factors going UP.', [k]);
    var before = this.steps.length;
    this.rebalance(path);
    if (this.steps.length === before) {
      this.steps.length = before;
      this.ask('Walk up checking balance factors. What happens at the first unbalanced node?', ['No rotation needed', 'LL → single right rotation', 'RR → single left rotation', 'LR → double rotation', 'RL → double rotation'], 'No rotation needed');
      this.snap('All balance factors are −1, 0 or +1 → still an AVL tree. No rotation needed.', [k]);
    }
  };
  AVL.prototype.remove = function (k) {
    var r = this.bstDelete(k);
    if (r.notFound) { this.snap(k + ' is not in the tree.', r.path.map(function (x) { return x.key; })); return; }
    var path = r.path.slice();
    for (var i = path.length - 1; i >= 0; i--) upd(path[i]);
    if (path.length) this.snap('Now walk UP from ' + path[path.length - 1].key + ' to the root, checking every balance factor (deletion may need more than one rotation).', path.map(function (x) { return x.key; }));
    var before = this.steps.length;
    this.rebalance(path);
    if (this.steps.length === before) {
      this.ask('Walk up checking balance factors. What happens at the first unbalanced node?', ['No rotation needed', 'LL → single right rotation', 'RR → single left rotation', 'LR → double rotation', 'RL → double rotation'], 'No rotation needed');
      this.snap('All balance factors are −1, 0 or +1 → still an AVL tree. No rotation needed.', []);
    }
    else this.snap('Reached the root → done.', []);
  };

  // ---------- Splay ----------
  function Splay(root) { BinTree.call(this, root); }
  Splay.prototype = Object.create(BinTree.prototype);
  // path: nodes root..x
  Splay.prototype.splay = function (path, why) {
    var x = path[path.length - 1];
    if (path.length === 1) { this.snap(x.key + ' is already the root → nothing to splay.', [x.key]); return; }
    this.snap(why + ' Splay ' + x.key + ' to the root.', [x.key]);
    while (path.length > 1) {
      var p = path[path.length - 2];
      var xLeft = p.left === x;
      if (path.length === 2) {
        this.ask('Splaying ' + x.key + ': which move comes next?', ['Zig', 'Zig-zig', 'Zig-zag'], 'Zig');
        var t = xLeft ? rotR(p) : rotL(p);
        this.root = t;
        this.snap('ZIG: ' + x.key + ' is the ' + (xLeft ? 'left' : 'right') + ' child of the root ' + p.key + ' → one ' + (xLeft ? 'right' : 'left') + ' rotation. ' + x.key + ' is now the root.', [x.key, p.key]);
        path = [x];
        break;
      }
      var g = path[path.length - 3], gg = path.length > 3 ? path[path.length - 4] : null;
      var pLeft = g.left === p, top;
      var desc = x.key + ' is the ' + (xLeft ? 'LEFT' : 'RIGHT') + ' child of ' + p.key + ', and ' + p.key + ' is the ' + (pLeft ? 'LEFT' : 'RIGHT') + ' child of ' + g.key;
      this.ask('Splaying ' + x.key + ': which move comes next?', ['Zig', 'Zig-zig', 'Zig-zag'], xLeft === pLeft ? 'Zig-zig' : 'Zig-zag');
      if (xLeft === pLeft) {
        // zig-zig: rotate g first, then p
        top = pLeft ? rotR(g) : rotL(g);
        top = pLeft ? rotR(top) : rotL(top);
        this.attach(gg, g, top);
        this.snap('ZIG-ZIG (' + (pLeft ? 'left-left' : 'right-right') + '): ' + desc + ' → rotate at grandparent ' + g.key + ' first, then at ' + p.key + '.', [x.key, p.key, g.key]);
      } else {
        // zig-zag: rotate p, then g
        if (pLeft) { g.left = rotL(p); top = rotR(g); } else { g.right = rotR(p); top = rotL(g); }
        this.attach(gg, g, top);
        this.snap('ZIG-ZAG (' + (pLeft ? 'left-right' : 'right-left') + '): ' + desc + ' → rotate at parent ' + p.key + ' first, then at ' + g.key + '. ' + x.key + ' ends up with ' + p.key + ' and ' + g.key + ' as its children.', [x.key, p.key, g.key]);
      }
      path = path.slice(0, path.length - 3); path.push(x);
    }
    fixAll(this.root);
  };
  Splay.prototype.insert = function (k) {
    var r = this.bstInsert(k);
    if (r.dup) { this.splay(r.path, k + ' already exists.'); return; }
    if (!r.path.length) { this.snap('Tree was empty → ' + k + ' becomes the root.', [k]); return; }
    fixAll(this.root);
    this.snap('Insert ' + k + ' like a normal BST: ' + this.pathText(k, r.path) + ' → new leaf.', [k]);
    this.splay(r.path.concat([r.node]), 'Splay the NEW node.');
  };
  Splay.prototype.search = function (k) {
    var p = this.path(k);
    if (!p.length) { this.snap('Empty tree.', []); return; }
    var found = cmp(p[p.length - 1].key, k) === 0;
    this.snap('Search ' + k + ': ' + this.pathText(k, p) + (found ? '' : ' → empty spot, NOT found.'), p.map(function (x) { return x.key; }));
    this.splay(p, found ? 'Found it →' : 'Not found → splay the LAST node visited (' + p[p.length - 1].key + ').');
  };
  Splay.prototype.remove = function (k) {
    var r = this.bstDelete(k);
    if (r.notFound) {
      if (!r.path.length) { this.snap('Empty tree.', []); return; }
      this.snap(k + ' is not in the tree.', r.path.map(function (x) { return x.key; }));
      this.splay(r.path, 'Not found → splay the LAST node visited (' + r.path[r.path.length - 1].key + ').');
      return;
    }
    fixAll(this.root);
    if (!r.parent) { this.snap('The removed node was the root, so there is no parent to splay. Done.', []); return; }
    this.splay(r.path, 'Rule: after deleting, splay the PARENT of the removed node (' + r.parent.key + ').');
  };

  // ---------- B-Tree ----------
  function BNode(keys, ch) { return { keys: keys || [], ch: ch || [] }; }
  function bclone(n) { return n ? { keys: n.keys.slice(), ch: n.ch.map(bclone) } : null; }
  function isLeaf(n) { return !n.ch.length; }
  // "[3 6]([1 2],[4 5],[7 8])"
  function parseBTree(s) {
    var i = 0; s = s.trim();
    function ws() { while (s[i] === ' ') i++; }
    function node() {
      ws(); if (s[i] !== '[') throw new Error('bad btree');
      var j = s.indexOf(']', i);
      var keys = s.slice(i + 1, j).trim().split(/[\s,]+/).filter(Boolean).map(parseKey);
      i = j + 1; ws();
      var n = BNode(keys, []);
      if (s[i] === '(') { i++; for (;;) { n.ch.push(node()); ws(); if (s[i] === ',') { i++; continue; } if (s[i] === ')') { i++; break; } } }
      return n;
    }
    return node();
  }
  function btToString(n) {
    if (!n) return '';
    return '[' + n.keys.join(' ') + ']' + (n.ch.length ? '(' + n.ch.map(btToString).join(',') + ')' : '');
  }

  function BTree(order, root) {
    this.m = order || 5; this.root = root || null; this.steps = []; this.delMode = 'auto';
  }
  BTree.prototype.maxK = function () { return this.m - 1; };
  BTree.prototype.minK = function () { return Math.ceil(this.m / 2) - 1; };
  BTree.prototype.snap = function (msg, hl, extra) {
    this.steps.push({ kind: 'btree', root: bclone(this.root), msg: msg, hl: hl || [], m: this.m, extra: extra || null, quiz: this._quiz || null });
    this._quiz = null;
  };
  BTree.prototype.ask = ask;
  function kstr(n) { return '[' + n.keys.join(' ') + ']'; }
  BTree.prototype.find = function (k) {
    // returns {path:[{node, idx}], node, i}
    var path = [], n = this.root;
    while (n) {
      var i = 0; while (i < n.keys.length && cmp(k, n.keys[i]) > 0) i++;
      if (i < n.keys.length && cmp(k, n.keys[i]) === 0) return { path: path, node: n, i: i };
      if (isLeaf(n)) return { path: path, node: null, leaf: n, i: i };
      path.push({ node: n, idx: i });
      n = n.ch[i];
    }
    return { path: path, node: null };
  };
  BTree.prototype.search = function (k) {
    var f = this.find(k);
    this.snap(f.node ? 'Found ' + k + ' (visited ' + (f.path.length + 1) + ' node' + (f.path.length ? 's' : '') + ').' : k + ' is not in the tree.', [k]);
  };
  BTree.prototype.insert = function (k) {
    if (!this.root) { this.root = BNode([k]); this.snap('Tree was empty → ' + k + ' starts the root.', [k]); return; }
    var f = this.find(k);
    if (f.node) { this.snap(k + ' is already in the tree (no duplicates).', [k]); return; }
    var leaf = f.leaf, path = f.path;
    this.ask('Insert ' + k + ' into the leaf ' + kstr(leaf) + ' (max ' + this.maxK() + ' keys). What happens?', ['It fits', 'Overflow → split'], leaf.keys.length + 1 <= this.maxK() ? 'It fits' : 'Overflow → split');
    leaf.keys.splice(f.i, 0, k);
    var max = this.maxK();
    if (leaf.keys.length <= max) { this.snap('Insert ' + k + ' into leaf ' + kstr(leaf) + ' (' + leaf.keys.length + ' ≤ ' + max + ' keys, fits).', [k]); return; }
    var n = leaf;
    this.snap('Insert ' + k + ' into leaf → ' + kstr(n) + ' has ' + n.keys.length + ' keys, but max is ' + max + ' → OVERFLOW!', [k], { over: true });
    while (n.keys.length > max) {
      var mid = Math.floor((n.keys.length - 1) / 2), up = n.keys[mid];
      this.ask('Split ' + kstr(n) + ': which key moves UP?', n.keys.slice(), up);
      var L = BNode(n.keys.slice(0, mid), n.ch.slice(0, mid + 1));
      var R = BNode(n.keys.slice(mid + 1), n.ch.slice(mid + 1));
      var parent = path.length ? path[path.length - 1] : null;
      if (!parent) {
        this.root = BNode([up], [L, R]);
        this.snap('SPLIT ' + kstr(n) + ': middle key ' + up + ' goes UP and becomes a NEW ROOT. Tree grows one level taller.', [up]);
        return;
      }
      path.pop();
      var P = parent.node, idx = parent.idx;
      P.keys.splice(idx, 0, up); P.ch.splice(idx, 1, L, R);
      n = P;
      if (P.keys.length > max) {
        this.snap('SPLIT: middle key ' + up + ' goes UP into the parent → parent ' + kstr(P) + ' now has ' + P.keys.length + ' keys → parent OVERFLOWS too!', [up], { over: true });
      } else {
        this.snap('SPLIT: middle key ' + up + ' goes UP into the parent ' + kstr(P) + '. Left half ' + kstr(L) + ', right half ' + kstr(R) + '.', [up]);
      }
    }
  };
  BTree.prototype.remove = function (k) {
    var f = this.find(k);
    if (!f.node) { this.snap(k + ' is not in the tree.', []); return; }
    var min = this.minK(), n = f.node, path = f.path;
    if (!isLeaf(n)) {
      // find predecessor leaf and successor leaf
      var pp = path.concat([{ node: n, idx: f.i }]), p = n.ch[f.i];
      while (!isLeaf(p)) { pp.push({ node: p, idx: p.ch.length - 1 }); p = p.ch[p.ch.length - 1]; }
      var sp = path.concat([{ node: n, idx: f.i + 1 }]), s = n.ch[f.i + 1];
      while (!isLeaf(s)) { sp.push({ node: s, idx: 0 }); s = s.ch[0]; }
      var useSucc = this.delMode === 'successor' || (this.delMode === 'auto' && p.keys.length <= min && s.keys.length > min);
      var rep = useSucc ? s.keys[0] : p.keys[p.keys.length - 1];
      var why = this.delMode === 'auto' ? (useSucc ? ' (predecessor\'s leaf has no spare key, successor\'s leaf does)' : (p.keys.length > min ? ' (its leaf has a spare key)' : '')) : '';
      this.ask(k + ' is in an internal node. What do you do first?', ['Swap in its predecessor', 'Swap in its successor'], useSucc ? 'Swap in its successor' : 'Swap in its predecessor');
      this.snap(k + ' is in an INTERNAL node → swap in its inorder ' + (useSucc ? 'SUCCESSOR ' : 'PREDECESSOR ') + rep + why + ', then delete ' + rep + ' from its leaf.', [k, rep]);
      n.keys[f.i] = rep;
      if (useSucc) { s.keys.shift(); n = s; path = sp; } else { p.keys.pop(); n = p; path = pp; }
    } else {
      n.keys.splice(f.i, 1);
    }
    if (n === this.root || n.keys.length >= min) {
      if (n === this.root && !n.keys.length) { this.root = null; this.snap('Removed ' + k + '. Tree is now empty.', []); return; }
      this.snap('Removed ' + k + '. Leaf ' + kstr(n) + ' still has ≥ ' + min + ' keys → done.', []);
      return;
    }
    this.snap('Removed ' + k + ' → node ' + kstr(n) + ' has ' + n.keys.length + ' key' + (n.keys.length === 1 ? '' : 's') + ', minimum is ' + min + ' → UNDERFLOW!', [], { under: true });
    while (path.length && n.keys.length < min) {
      var par = path.pop(), P = par.node, i = par.idx;
      var L = i > 0 ? P.ch[i - 1] : null, R = i < P.ch.length - 1 ? P.ch[i + 1] : null;
      if (L && L.keys.length > min) {
        var down = P.keys[i - 1], upk = L.keys.pop();
        n.keys.unshift(down); P.keys[i - 1] = upk;
        if (!isLeaf(L)) n.ch.unshift(L.ch.pop());
        this.ask('Fix the underflow. Check the siblings next to it: which fix?', ['Borrow from left sibling', 'Borrow from right sibling', 'Merge with left sibling', 'Merge with right sibling'], 'Borrow from left sibling');
        this.snap('BORROW from LEFT sibling (it has a spare key): ' + down + ' comes DOWN from the parent, ' + upk + ' goes UP to replace it.', [down, upk]);
        return;
      }
      if (R && R.keys.length > min) {
        var down2 = P.keys[i], upk2 = R.keys.shift();
        n.keys.push(down2); P.keys[i] = upk2;
        if (!isLeaf(R)) n.ch.push(R.ch.shift());
        this.ask('Fix the underflow. Check the siblings next to it: which fix?', ['Borrow from left sibling', 'Borrow from right sibling', 'Merge with left sibling', 'Merge with right sibling'], 'Borrow from right sibling');
        this.snap('BORROW from RIGHT sibling (it has a spare key): ' + down2 + ' comes DOWN from the parent, ' + upk2 + ' goes UP to replace it.', [down2, upk2]);
        return;
      }
      var sep;
      if (L) {
        sep = P.keys[i - 1];
        L.keys = L.keys.concat([sep], n.keys); L.ch = L.ch.concat(n.ch);
        P.keys.splice(i - 1, 1); P.ch.splice(i, 1);
        this.ask('Fix the underflow. Check the siblings next to it: which fix?', ['Borrow from left sibling', 'Borrow from right sibling', 'Merge with left sibling', 'Merge with right sibling'], 'Merge with left sibling');
        this.snap('No sibling has a spare key → MERGE with LEFT sibling: ' + kstr(L) + ' — key ' + sep + ' comes DOWN from the parent.', [sep]);
      } else {
        sep = P.keys[i];
        n.keys = n.keys.concat([sep], R.keys); n.ch = n.ch.concat(R.ch);
        P.keys.splice(i, 1); P.ch.splice(i + 1, 1);
        this.ask('Fix the underflow. Check the siblings next to it: which fix?', ['Borrow from left sibling', 'Borrow from right sibling', 'Merge with left sibling', 'Merge with right sibling'], 'Merge with right sibling');
        this.snap('No sibling has a spare key → MERGE with RIGHT sibling: ' + kstr(n) + ' — key ' + sep + ' comes DOWN from the parent.', [sep]);
      }
      n = P;
      if (n === this.root) {
        if (!n.keys.length) { this.root = n.ch[0]; this.snap('The root is now EMPTY → remove it. Tree shrinks one level.', []); }
        return;
      }
      if (n.keys.length < min) this.snap('Now the parent ' + kstr(n) + ' has too few keys (min ' + min + ') → UNDERFLOW moves up. Fix it the same way.', [], { under: true });
    }
  };

  // ---------- factory ----------
  function make(type, opts) {
    opts = opts || {};
    var t;
    if (type === 'btree') {
      t = new BTree(opts.order || 5, opts.init ? parseBTree(opts.init) : null);
    } else {
      var root = opts.init ? parseBinary(opts.init) : null;
      t = type === 'avl' ? new AVL(root) : type === 'splay' ? new Splay(root) : new BST(root);
    }
    if (opts.delMode) t.delMode = opts.delMode;
    return t;
  }
  // "insert 1 2 3; delete 4; search 5"
  function parseOps(s) {
    var out = [];
    (s || '').split(';').forEach(function (part) {
      var tok = part.trim().split(/[\s,]+/).filter(Boolean);
      if (!tok.length) return;
      var op = tok[0].toLowerCase();
      if (op === 'access' || op === 'find') op = 'search';
      if (op === 'del' || op === 'remove') op = 'delete';
      if (op === 'preorder' || op === 'inorder' || op === 'postorder') { out.push({ op: op }); return; }
      tok.slice(1).forEach(function (k) { out.push({ op: op, key: parseKey(k) }); });
    });
    return out;
  }
  function run(t, op) {
    if (op.op === 'insert') t.insert(op.key);
    else if (op.op === 'delete') t.remove(op.key);
    else if (op.op === 'search') t.search(op.key);
    else if (t.traverse) t.traverse(op.op);
  }

  // ---------- SVG rendering ----------
  var SVGNS = 'http://www.w3.org/2000/svg';
  function el(name, attrs, text) {
    var e = document.createElementNS(SVGNS, name);
    for (var a in attrs) e.setAttribute(a, attrs[a]);
    if (text != null) e.textContent = text;
    return e;
  }
  function renderBinary(root, opts) {
    opts = opts || {};
    var hl = (opts.hl || []).map(String), bad = opts.bad != null ? String(opts.bad) : null, cur = opts.cur != null ? String(opts.cur) : null;
    var GX = 46, GY = 62, R = 18, PAD = 28;
    var nodes = [], idx = 0, maxD = 0;
    (function walk(n, d) {
      if (!n) return;
      walk(n.left, d + 1);
      n._x = idx++; n._d = d; if (d > maxD) maxD = d; nodes.push(n);
      walk(n.right, d + 1);
    })(root, 0);
    var W = Math.max(1, idx) * GX + PAD, H = (maxD + 1) * GY + PAD;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'tree-svg', role: 'img' });
    svg.style.maxWidth = W * 1.15 + 'px';
    function X(n) { return PAD / 2 + n._x * GX + GX / 2; }
    function Y(n) { return PAD / 2 + n._d * GY + R + 4; }
    nodes.forEach(function (n) {
      [n.left, n.right].forEach(function (c) {
        if (c) svg.appendChild(el('line', { x1: X(n), y1: Y(n), x2: X(c), y2: Y(c), class: 'edge' }));
      });
    });
    nodes.forEach(function (n) {
      var k = String(n.key);
      var cls = 'node' + (k === bad ? ' bad' : hl.indexOf(k) >= 0 ? ' hl' : '') + (k === cur ? ' cur' : '');
      var g = el('g', { class: cls });
      g.appendChild(el('circle', { cx: X(n), cy: Y(n), r: R }));
      g.appendChild(el('text', { x: X(n), y: Y(n) + 5, 'text-anchor': 'middle' }, k));
      if (opts.showBF) {
        var b = h(n.left) - h(n.right);
        g.appendChild(el('text', { x: X(n) + R + 2, y: Y(n) - R + 4, class: 'bf' + (Math.abs(b) > 1 ? ' bad' : '') }, (b > 0 ? '+' : '') + b));
      }
      svg.appendChild(g);
    });
    if (!root) svg.appendChild(el('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', class: 'empty' }, '(empty tree)'));
    return svg;
  }
  function renderBTree(root, opts) {
    opts = opts || {};
    var hl = (opts.hl || []).map(String), m = opts.m || 5;
    var CW = 30, CH = 30, GAPX = 14, GY = 72, PAD = 20;
    var max = m - 1, min = Math.ceil(m / 2) - 1;
    function nw(n) { return Math.max(1, n.keys.length) * CW; }
    function sw(n) {
      if (!n.ch.length) return (n._w = nw(n));
      var s = 0; n.ch.forEach(function (c, i) { s += sw(c) + (i ? GAPX : 0); });
      return (n._w = Math.max(nw(n), s));
    }
    var maxD = 0;
    function place(n, x, d) {
      n._d = d; if (d > maxD) maxD = d;
      n._cx = x + n._w / 2;
      if (n.ch.length) {
        var s = 0; n.ch.forEach(function (c, i) { s += c._w + (i ? GAPX : 0); });
        var cx = x + (n._w - s) / 2;
        n.ch.forEach(function (c) { place(c, cx, d + 1); cx += c._w + GAPX; });
      }
    }
    if (!root) {
      var s0 = el('svg', { viewBox: '0 0 200 60', class: 'tree-svg' });
      s0.style.maxWidth = '220px';
      s0.appendChild(el('text', { x: 100, y: 35, 'text-anchor': 'middle', class: 'empty' }, '(empty tree)'));
      return s0;
    }
    sw(root); place(root, PAD / 2, 0);
    var W = root._w + PAD, H = (maxD + 1) * GY - (GY - CH) + PAD;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'tree-svg' });
    svg.style.maxWidth = W * 1.25 + 'px';
    function top(n) { return PAD / 2 + n._d * GY; }
    (function edges(n) {
      var left = n._cx - nw(n) / 2;
      n.ch.forEach(function (c, i) {
        svg.appendChild(el('line', { x1: left + i * CW * (n.keys.length ? 1 : 0), y1: top(n) + CH, x2: c._cx, y2: top(c), class: 'edge' }));
        edges(c);
      });
    })(root);
    (function draw(n) {
      var left = n._cx - nw(n) / 2, t = top(n);
      var state = n.keys.length > max ? ' over' : (n !== root && n.keys.length < min ? ' under' : '');
      var g = el('g', { class: 'bnode' + state });
      g.appendChild(el('rect', { x: left, y: t, width: nw(n), height: CH, rx: 5 }));
      n.keys.forEach(function (k, i) {
        if (i) g.appendChild(el('line', { x1: left + i * CW, y1: t, x2: left + i * CW, y2: t + CH, class: 'sep' }));
        var on = hl.indexOf(String(k)) >= 0;
        if (on) g.appendChild(el('rect', { x: left + i * CW + 2, y: t + 2, width: CW - 4, height: CH - 4, rx: 4, class: 'khl' }));
        g.appendChild(el('text', { x: left + i * CW + CW / 2, y: t + CH / 2 + 5, 'text-anchor': 'middle', class: on ? 'on' : '' }, String(k)));
      });
      svg.appendChild(g);
      n.ch.forEach(draw);
    })(root);
    return svg;
  }
  function renderStep(step) {
    return step.kind === 'btree'
      ? renderBTree(step.root, { hl: step.hl, m: step.m })
      : renderBinary(step.root, { hl: step.hl, showBF: step.showBF, bad: step.extra && step.extra.bad, cur: step.extra && step.extra.cur });
  }

  // ---------- Player UI ----------
  var PREDICT_KEY = 'predictMode';
  function predictOn() { try { return localStorage.getItem(PREDICT_KEY) !== 'off'; } catch (e) { return true; } }
  function setPredict(on) { try { localStorage.setItem(PREDICT_KEY, on ? 'on' : 'off'); } catch (e) {} }
  var allPlayers = [];

  function Player(host) {
    var cfg = host.dataset;
    allPlayers.push(this);
    this.answers = {};
    this.host = host;
    this.type = cfg.type || 'bst';
    this.order = Number(cfg.order || 5);
    this.delMode = cfg.del || (this.type === 'btree' ? 'auto' : 'successor');
    this.initStr = cfg.init || '';
    this.preOps = cfg.pre || '';
    this.interactive = 'interactive' in cfg;
    this.build();
    this.reset(cfg.ops || '');
  }
  Player.prototype.fresh = function () {
    var t = make(this.type, { order: this.order, init: this.initStr, delMode: this.delMode });
    parseOps(this.preOps).forEach(function (o) { run(t, o); });
    t.steps = [];
    return t;
  };
  Player.prototype.reset = function (ops) {
    this.tree = this.fresh();
    this.tree.snap(ops ? 'Start. Press ▶ Next to go step by step.' : (this.interactive ? 'Type keys below and press a button.' : 'Start.'), []);
    var list = parseOps(ops), t = this.tree;
    list.forEach(function (o) { run(t, o); });
    if (list.length && !list.every(function (o) { return !o.key && o.key !== 0; })) t.snap('Done ✔ — final tree.', []);
    this.answers = {};
    this.i = 0; this.show();
  };
  Player.prototype.build = function () {
    var self = this, H = this.host;
    H.classList.add('player');
    H.innerHTML = '';
    var stage = document.createElement('div'); stage.className = 'stage';
    var cap = document.createElement('div'); cap.className = 'caption'; cap.setAttribute('aria-live', 'polite');
    var bar = document.createElement('div'); bar.className = 'pbar';
    function btn(txt, title, fn) { var b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.title = title; b.addEventListener('click', fn); bar.appendChild(b); return b; }
    this.bFirst = btn('⏮', 'First step', function () { self.go(0); });
    this.bPrev = btn('◀ Back', 'Previous step', function () { self.go(self.i - 1); });
    this.counter = document.createElement('span'); this.counter.className = 'counter'; bar.appendChild(this.counter);
    this.bNext = btn('Next ▶', 'Next step', function () { self.go(self.i + 1); });
    this.bLast = btn('⏭', 'Last step', function () { self.go(self.steps().length - 1); });
    this.bPlay = btn('▶▶ Auto', 'Play automatically (skips the questions)', function () { self.toggleAuto(); });
    this.bPredict = btn('', 'When on, the player asks you to predict each key step before showing it', function () {
      setPredict(!predictOn());
      allPlayers.forEach(function (p) { p.syncPredict(); });
    });
    this.bPredict.className = 'predict-btn';
    var legend = document.createElement('span'); legend.className = 'legend';
    legend.innerHTML = '<i class="lg-hl"></i>involved <i class="lg-bad"></i>problem' + (this.type === 'btree' ? ' <i class="lg-under"></i>too few keys' : '') + (this.type !== 'btree' ? ' <i class="lg-cur"></i>visiting' : '');
    bar.appendChild(legend);
    this.syncPredict();
    H.appendChild(stage); H.appendChild(cap); H.appendChild(bar);
    this.stage = stage; this.cap = cap;
    H.tabIndex = 0;
    H.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.key === 'ArrowRight') { self.go(self.i + 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { self.go(self.i - 1); e.preventDefault(); }
    });
    if (this.interactive) {
      var form = document.createElement('div'); form.className = 'pform';
      var inp = document.createElement('input'); inp.type = 'text'; inp.placeholder = 'e.g. 50 30 70 20';
      inp.setAttribute('aria-label', 'Keys');
      form.appendChild(inp);
      function act(op, label) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.className = 'op';
        b.addEventListener('click', function () {
          var keys = inp.value.trim(); if (!keys) { inp.focus(); return; }
          self.apply(op + ' ' + keys); inp.value = ''; inp.focus();
        });
        form.appendChild(b);
      }
      act('insert', 'Insert');
      act('delete', 'Delete');
      act('search', this.type === 'splay' ? 'Search / Access' : 'Search');
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var v = inp.value.trim(); if (v) { self.apply('insert ' + v); inp.value = ''; } } });
      if (this.type === 'btree') {
        var sel = document.createElement('select'); sel.setAttribute('aria-label', 'Order');
        [3, 5, 7].forEach(function (o) { var op = document.createElement('option'); op.value = o; op.textContent = 'Order ' + o; if (o === self.order) op.selected = true; sel.appendChild(op); });
        sel.addEventListener('change', function () { self.order = Number(sel.value); self.initStr = ''; self.preOps = ''; self.reset(''); });
        form.appendChild(sel);
      }
      var clr = document.createElement('button'); clr.type = 'button'; clr.textContent = 'Clear'; clr.className = 'ghost';
      clr.addEventListener('click', function () { self.initStr = ''; self.preOps = ''; self.reset(''); });
      form.appendChild(clr);
      if (this.type !== 'btree') {
        ['preorder', 'inorder', 'postorder'].forEach(function (k) {
          var tb = document.createElement('button'); tb.type = 'button'; tb.className = 'ghost';
          tb.textContent = k.charAt(0).toUpperCase() + k.slice(1);
          tb.title = 'Animate a ' + k + ' traversal of the current tree';
          tb.addEventListener('click', function () { self.apply(k); });
          form.appendChild(tb);
        });
      }
      var rnd = document.createElement('button'); rnd.type = 'button'; rnd.textContent = '🎲 Random'; rnd.className = 'ghost';
      rnd.addEventListener('click', function () {
        var s = {}, a = []; while (a.length < 7) { var v = 1 + Math.floor(Math.random() * 99); if (!s[v]) { s[v] = 1; a.push(v); } }
        inp.value = a.join(' '); inp.focus();
      });
      form.appendChild(rnd);
      var hint = document.createElement('div'); hint.className = 'phint';
      hint.textContent = 'Tip: type several keys separated by spaces. Enter = Insert. Use ◀ / ▶ (or arrow keys) to replay each step.';
      H.appendChild(form); H.appendChild(hint);
    }
  };
  Player.prototype.steps = function () { return this.tree.steps; };
  Player.prototype.apply = function (ops) {
    var t = this.tree, startLen = t.steps.length;
    // continue from the current final tree
    var last = t.steps[t.steps.length - 1];
    if (last && /^Done ✔/.test(last.msg)) t.steps.pop();
    startLen = t.steps.length;
    parseOps(ops).forEach(function (o) { run(t, o); });
    var hasKeys = parseOps(ops).some(function (o) { return o.key != null; });
    if (hasKeys && t.steps.length > startLen + 1) t.snap('Done ✔ — final tree.', []);
    this.go(startLen);
  };
  Player.prototype.syncPredict = function () {
    var on = predictOn();
    this.bPredict.textContent = on ? '🧠 Predict: on' : '🧠 Predict: off';
    this.bPredict.classList.toggle('on', on);
    this.bPredict.setAttribute('aria-pressed', on ? 'true' : 'false');
  };
  Player.prototype.go = function (i, auto) {
    var n = this.steps().length;
    if (this.pending) {                       // Next pressed while a question is open → reveal
      if (i > this.i - 0) { this.answers[this.i] = { skipped: true }; this.pending = false; this.show(); return; }
      this.pending = false;
    }
    i = Math.max(0, Math.min(n - 1, i));
    var st = this.steps()[i];
    if (!auto && predictOn() && i === this.i + 1 && st.quiz && !this.answers[i]) {
      this.i = i; this.pending = true; this.showQuiz(); return;
    }
    this.i = i;
    this.show();
  };
  Player.prototype.showQuiz = function () {
    var self = this, st = this.steps()[this.i], prev = this.steps()[this.i - 1], q = st.quiz;
    this.stage.innerHTML = '';
    this.stage.appendChild(renderStep(prev));
    this.cap.className = 'caption quiz';
    this.cap.innerHTML = '';
    var h = document.createElement('div'); h.className = 'qtext'; h.textContent = '🤔 Predict: ' + q.q;
    var row = document.createElement('div'); row.className = 'qopts';
    q.options.forEach(function (opt) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = opt;
      b.addEventListener('click', function () {
        self.answers[self.i] = { choice: opt, right: String(opt) === String(q.answer) };
        self.pending = false; self.show();
      });
      row.appendChild(b);
    });
    var skip = document.createElement('button'); skip.type = 'button'; skip.className = 'qskip'; skip.textContent = 'Just show me';
    skip.addEventListener('click', function () { self.answers[self.i] = { skipped: true }; self.pending = false; self.show(); });
    row.appendChild(skip);
    this.cap.appendChild(h); this.cap.appendChild(row);
    var n = this.steps().length;
    this.counter.textContent = 'Step ' + (this.i + 1) + ' / ' + n;
    this.bFirst.disabled = this.bPrev.disabled = false;
    this.bNext.disabled = false; this.bLast.disabled = this.i >= n - 1;
    var first = row.querySelector('button'); if (first && this.host.contains(document.activeElement)) first.focus();
  };
  Player.prototype.toggleAuto = function () {
    var self = this;
    if (this.timer) { clearInterval(this.timer); this.timer = null; this.bPlay.textContent = '▶▶ Auto'; return; }
    if (this.i >= this.steps().length - 1) this.i = 0;
    this.bPlay.textContent = '⏸ Pause';
    this.show();
    this.timer = setInterval(function () {
      if (self.i >= self.steps().length - 1) { self.toggleAuto(); return; }
      self.go(self.i + 1, true);
    }, 1800);
  };
  Player.prototype.show = function () {
    var st = this.steps()[this.i];
    this.stage.innerHTML = '';
    this.stage.appendChild(renderStep(st));
    var cls = 'caption' + (st.extra && st.extra.over ? ' warn' : '') + (st.extra && st.extra.under ? ' warn' : '') + (st.extra && st.extra.bad != null ? ' warn' : '') + (/^Done/.test(st.msg) || (st.extra && st.extra.result) ? ' ok' : '');
    var a = this.answers[this.i];
    if (a && !a.skipped) cls += a.right ? ' right' : ' wrong';
    this.cap.className = cls;
    this.cap.innerHTML = '';
    if (a && !a.skipped && st.quiz) {
      var fb = document.createElement('div'); fb.className = 'feedback';
      fb.textContent = a.right ? '✔ Correct: ' + st.quiz.answer : '✘ You chose “' + a.choice + '”. The answer is: ' + st.quiz.answer;
      this.cap.appendChild(fb);
    }
    this.cap.appendChild(document.createTextNode(st.msg));
    var n = this.steps().length;
    this.counter.textContent = 'Step ' + (this.i + 1) + ' / ' + n;
    this.bFirst.disabled = this.bPrev.disabled = this.i === 0;
    this.bNext.disabled = this.bLast.disabled = this.i >= n - 1;
  };

  function renderGeneral(root, opts) {
    opts = opts || {};
    var hl = (opts.hl || []).map(String);
    var GX = 50, GY = 66, R = 18, PAD = 28, leaf = 0, maxD = 0, all = [];
    (function lay(n, d) {
      n._d = d; if (d > maxD) maxD = d; all.push(n);
      if (!n.ch.length) { n._x = leaf++; return; }
      n.ch.forEach(function (c) { lay(c, d + 1); });
      n._x = (n.ch[0]._x + n.ch[n.ch.length - 1]._x) / 2;
    })(root, 0);
    var W = leaf * GX + PAD, H = (maxD + 1) * GY + PAD;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'tree-svg', role: 'img' });
    svg.style.maxWidth = W * 1.15 + 'px';
    function X(n) { return PAD / 2 + n._x * GX + GX / 2; }
    function Y(n) { return PAD / 2 + n._d * GY + R + 4; }
    all.forEach(function (n) { n.ch.forEach(function (c) { svg.appendChild(el('line', { x1: X(n), y1: Y(n), x2: X(c), y2: Y(c), class: 'edge' })); }); });
    all.forEach(function (n) {
      var g = el('g', { class: 'node' + (hl.indexOf(n.key) >= 0 ? ' hl' : '') });
      g.appendChild(el('circle', { cx: X(n), cy: Y(n), r: R }));
      g.appendChild(el('text', { x: X(n), y: Y(n) + 5, 'text-anchor': 'middle' }, n.key));
      svg.appendChild(g);
    });
    return svg;
  }

  // static diagrams: <div class="tree" data-bin="..."> or data-btree="..." [data-hl] [data-bf] [data-order]
  function renderStatic(host) {
    var d = host.dataset, hl = d.hl ? d.hl.split(',').map(function (s) { return s.trim(); }) : [];
    var svg;
    if (d.gen != null) svg = renderGeneral(parseGeneral(d.gen), { hl: hl });
    else if (d.btree != null) svg = renderBTree(parseBTree(d.btree), { hl: hl, m: Number(d.order || 5) });
    else svg = renderBinary(parseBinary(d.bin), { hl: hl, showBF: 'bf' in d, bad: d.bad });
    host.innerHTML = '';
    host.appendChild(svg);
  }

  function initAll(doc) {
    doc = doc || document;
    Array.prototype.forEach.call(doc.querySelectorAll('.tree[data-bin], .tree[data-btree], .tree[data-gen]'), renderStatic);
    Array.prototype.forEach.call(doc.querySelectorAll('[data-player]'), function (h) { h._player = new Player(h); });
  }

  global.Trees = {
    make: make, parseOps: parseOps, run: run, parseBinary: parseBinary, parseBTree: parseBTree,
    binToString: binToString, btToString: btToString, Player: Player, initAll: initAll
  };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { initAll(); });
    else initAll();
  }
})(typeof window !== 'undefined' ? window : globalThis);
