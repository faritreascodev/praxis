// RFC 4180 with a detected separator. Spreadsheets in Spanish export with semicolons.
export const separators = [",", ";", "\t"];
export function parseCsv(text: string, given?: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const head = source.split(/\r?\n/, 1)[0];
  const separator =
    given ??
    separators.reduce((best, s) =>
      head.split(s).length > head.split(best).length ? s : best,
    );
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  const push = () => {
    row.push(cell.trim());
    cell = "";
  };
  const end = () => {
    push();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') {
        cell += c;
        i++;
      } else quoted = false;
    } else if (c === '"' && !cell.trim()) {
      quoted = true;
      cell = "";
    } else if (c === separator) push();
    else if (c === "\n") end();
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) end();
  return rows;
}
// A leading formula character would run when the file is opened in a spreadsheet.
export function toCsv(rows: (string | number)[][]) {
  return (
    "\uFEFF" +
    rows
      .map((r) =>
        r
          .map((v) => {
            const s =
              typeof v === "string" && /^[=+\-@\t\r]/.test(v)
                ? "'" + v
                : String(v);
            return /[",\n\r;]/.test(s)
              ? '"' + s.replaceAll('"', '""') + '"'
              : s;
          })
          .join(","),
      )
      .join("\r\n")
  );
}
export function download(name: string, content: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
