// Shared by the static reference reader and the read-only plugin.
export function decode(table, row) {
  const fields = [];
  for (let j = 1; j < row.length; j += 2) fields.push([table.header[row[j]], table.terms[row[j + 1]]]);
  return fields;
}
export const normalize = (value) =>
  String(value)
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_\s-]+/g, ' ')
    .trim();
export function describe(table, row) {
  const fields = decode(table, row),
    col = Object.fromEntries(fields),
    rel = col.Relationship;
  const chain = (re) => fields.filter(([k]) => re.test(k)).map(([, v]) => v);
  const as = chain(/^AS\/\d+$/),
    ct = chain(/^CT\/\d+$/),
    markers = chain(/^B\w+\/\d+$/);
  const ids = chain(/ID$/).filter((v) => /^[A-Z]+:\d+$/.test(v));
  const label = rel
    ? [fields[0]?.[1], rel.replaceAll('_', ' '), col.BodySubPart || col.Structure2Name || col.BodyPart]
        .filter(Boolean)
        .join('  ·  ')
    : [as.at(-1), ct.at(-1) || markers[0]].filter(Boolean).join('  ·  ');
  return { title: label || fields[0][1], ids, as, ct, markers, fields };
}
export const caution =
  'A reference row reports associations from its authors. Candidate markers cannot establish identity alone. Matching identifiers connect concepts across independent sources, without spatial alignment.';
