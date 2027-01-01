// Just enough Word to store a policy and read it back: headings, paragraphs, bullets, table rows, code.
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { Block } from "./types";

/** XML has no room for control characters. */
const esc = (s: string): string => Array.from(s).filter(c => c >= " " || c === "\n" || c === "\t").join("").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const un = (s: string): string => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, "&");
const STYLE: { [k: string]: string } = { h1: "Heading1", h2: "Heading2", h3: "Heading3", h4: "Heading4", p: "Normal", li: "ListBullet", tr: "TableText", pre: "Code" };
const KIND: { [k: string]: string } = {}; Object.keys(STYLE).forEach(k => { KIND[STYLE[k]] = k; });
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006/";
const style = (id: string, name: string, ppr: string, rpr: string): string => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
const head = (n: number, size: number): string => style(`Heading${n}`, `heading ${n}`, `<w:keepNext/><w:spacing w:before="${360 - n * 40}" w:after="100"/><w:outlineLvl w:val="${n - 1}"/>`, `<w:b/><w:color w:val="1B2140"/><w:sz w:val="${size}"/>`);
const STYLES = `${X}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="271" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${head(1, 40)}${head(2, 30)}${head(3, 25)}${head(4, 23)}` +
  `${style("ListBullet", "List Bullet", '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:spacing w:after="70"/>', "")}${style("TableText", "Table Text", '<w:pBdr><w:bottom w:val="single" w:sz="4" w:space="4" w:color="BBBBBB"/></w:pBdr>', "")}${style("Code", "Code", "", '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="19"/>')}</w:styles>`;
const NUMBERS = `${X}<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:pPr><w:ind w:left="540" w:hanging="270"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
const M = "application/vnd.openxmlformats-officedocument.wordprocessingml.";

export function writeDocx(blocks: Block[]): Uint8Array {
  const body = blocks.map(([k, t]) => `<w:p><w:pPr><w:pStyle w:val="${STYLE[k] || "Normal"}"/></w:pPr><w:r><w:t xml:space="preserve">${esc(t)}</w:t></w:r></w:p>`).join("");
  const f: { [n: string]: string } = {
    "[Content_Types].xml": `${X}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${M}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${M}styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${M}numbering+xml"/></Types>`,
    "_rels/.rels": `${X}<Relationships xmlns="${P}relationships"><Relationship Id="r1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels": `${X}<Relationships xmlns="${P}relationships"><Relationship Id="r1" Type="${R}/styles" Target="styles.xml"/><Relationship Id="r2" Type="${R}/numbering" Target="numbering.xml"/></Relationships>`,
    "word/document.xml": `${X}<w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1300" w:right="1300" w:bottom="1300" w:left="1300"/></w:sectPr></w:body></w:document>`,
    "word/styles.xml": STYLES, "word/numbering.xml": NUMBERS,
  };
  const z: { [n: string]: Uint8Array } = {}; Object.keys(f).forEach(n => { z[n] = strToU8(f[n]); });
  return zipSync(z, { level: 9 });
}

export function readDocx(file: Uint8Array): Block[] {
  const xml = strFromU8(unzipSync(file)["word/document.xml"]), out: Block[] = [];
  (xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) || []).forEach(p => {
    const text = (p.match(/<w:t[ >][\s\S]*?<\/w:t>|<w:tab\/>|<w:br\/>/g) || []).map(t => t[3] === "t" && t[4] !== "a" ? un(t.replace(/<[^>]+>/g, "")) : " ").join("").trim();
    if (text) out.push([KIND[(p.match(/<w:pStyle w:val="([^"]+)"/) || [])[1]] || "p", text]);
  });
  return out;
}
