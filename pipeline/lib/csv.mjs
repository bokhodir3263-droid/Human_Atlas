// Minimal RFC 4180 CSV parser (quoted fields, embedded commas/newlines) plus helpers
// for the HRA crosswalk tables, which carry ~10 metadata lines before the header row.

export function parseCsv(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

// Metadata block above the header: "Key:,Value" lines.
export function crosswalkMeta(rows, headerFirstCell) {
  const meta = { title: (rows[0] && rows[0][0]) || '' };
  for (const r of rows) {
    if (r[0] === headerFirstCell) break;
    if (r[0] && r[0].endsWith(':')) meta[r[0].slice(0, -1).trim()] = (r[1] || '').trim();
  }
  return meta;
}

// 3D crosswalk. Two layouts exist upstream:
//  - up to v1.5 (HRA v2.0): metadata lines, then a header row
//    anatomical_structure_of,source_spatial_entity,node_name,label,OntologyID,representation_of,glb file of single organs
//  - v1.11 (HRA v2.6): one file per donor, no header, 8 columns
//    anatomical_structure_of,source_spatial_entity,node_name,label,OntologyID,IRI,type,organ file
//    where type is mesh, surface or organizational.
const NODE_TYPES = new Set(['mesh', 'surface', 'organizational', '']); // one row per donor has every cell but the name empty
export function crosswalkRows(rows) {
  const h = rows.findIndex((r) => r[0] === 'anatomical_structure_of');
  const out = [];
  if (h < 0) {
    const body = rows.filter((r) => r.length > 1 && r[2]);
    if (!body.length || !body.every((r) => r.length === 8 && NODE_TYPES.has(r[6].trim()))) throw new Error('3D crosswalk: neither a header row nor the headerless 8-column layout');
    for (const r of body) {
      out.push({ node_name: r[2].trim(), label: r[3].trim(), OntologyID: r[4].trim(), representation_of: r[5].trim(), type: r[6].trim(), organ_file: r[7].trim() });
    }
    return out;
  }
  const head = rows[h].map((s) => s.trim());
  const col = (name) => head.indexOf(name);
  for (const r of rows.slice(h + 1)) {
    if (!r[col('node_name')]) continue;
    out.push({
      node_name: r[col('node_name')].trim(),
      label: (r[col('label')] || '').trim(),
      OntologyID: (r[col('OntologyID')] || '').trim(),
      representation_of: (r[col('representation_of')] || '').trim(),
      organ_file: (r[col('glb file of single organs')] || '').trim(),
    });
  }
  return out;
}

// 2D FTU crosswalk.
export function ftuRows(rows) {
  const h = rows.findIndex((r) => r[0] === 'organ_label');
  if (h < 0) throw new Error('2D crosswalk header row not found');
  const head = rows[h].map((s) => s.trim());
  const out = [];
  for (const r of rows.slice(h + 1)) {
    if (!r[0]) continue;
    const o = {};
    head.forEach((k, i) => (o[k] = (r[i] || '').trim()));
    out.push(o);
  }
  return out;
}
