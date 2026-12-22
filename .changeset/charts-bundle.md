---
"@mark1russell7/visuals": patch
---

The new entry `/charts/bundle` gives the bar chart, the line chart, their shared parts and the table view in one file. A page with no bundler loads this one file, not one file for each entry and shared chunk. The build makes it in a pass of its own: the file imports no other file and no package, so it has no three.js. Its budget is 104,700 bytes. A test fails when a module of the entry imports three.js.
