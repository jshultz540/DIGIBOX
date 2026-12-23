/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* Makes one self-contained page from index.html, css/ and js/.  Usage: node dev/build.js  ->  dist/digibox.html */
const fs = require("fs"),
  path = require("path"),
  root = path.join(__dirname, ".."),
  read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const safe = (f, s, bad) => {
  if (bad.test(s)) throw new Error(f + " contains text that would end its tag early: " + bad);
  return s;
};
let html = read("index.html");
html = html.replace(
  /<link rel="stylesheet" href="(css\/[^"]+)">/g,
  (_, f) => "<style>\n" + safe(f, read(f), /<\/style/i) + "</style>",
);
html = html.replace(
  /<script src="(js\/[^"]+)"><\/script>/g,
  (_, f) => "<script>\n" + safe(f, read(f), /<\/script|<!--/i) + "</script>",
);
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
fs.writeFileSync(path.join(root, "dist/digibox.html"), html);
console.log("dist/digibox.html", Math.round(html.length / 1024) + " KB");
