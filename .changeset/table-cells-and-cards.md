---
"@mark1russell7/visuals": patch
---

The table view of `/charts/table` takes the option `content`: a page gives its own node for a cell, for example a link with a note, a chip or a button. A control in a row keeps its clicks and its keys, and the sort and the filter still use the values. With the option `narrow: "cards"`, each row is a card in a narrow box, with the name of each column and with the roles of a table. `mountTable` has the prop `narrow`, and `mountForms` gives both options to its table. PATCH: new options before 1.0.0, and their defaults keep the table as it was.
