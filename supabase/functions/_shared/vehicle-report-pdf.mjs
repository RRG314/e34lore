import { reportReferenceLabel, reportRecordSections, reportPhotoSections } from "./vehicle-report-format.mjs";
import { PDFDocument, PDFString, StandardFonts, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

export const reportDisclaimer =
  "Owner-created information for review. Not a repair estimate, inspection certification, or authorization to diagnose or perform repairs.";
const purposes = {
  summary: "Vehicle summary",
  history: "Service history",
  "service-request": "Service request",
  diagnostic: "Diagnostic notes",
  restoration: "Restoration progress",
  condition: "Condition and observations",
  custom: "Custom report",
};
const ink = rgb(0.13, 0.19, 0.16),
  muted = rgb(0.35, 0.39, 0.36),
  line = rgb(0.8, 0.83, 0.79),
  accent = rgb(0.2, 0.33, 0.26);

/** One document renderer for owner downloads, shared revisions and email attachments. */
export async function vehicleReportPdf(
  doc,
  { fontBytes, photo = async () => null } = {},
) {
  if (!fontBytes)
    throw Error("The report font could not load. Try again when connected.");
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontBytes, { subset: true });
  const brandFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  const photographs = reportPhotoSections(doc.photos);
  pdf.setTitle(doc.title);
  pdf.setSubject(purposes[doc.purpose] || "Vehicle report");
  pdf.setCreator("E34 Lore");
  pdf.setProducer("E34 Lore");
  const issued = new Date(doc.issued_at);
  if (Number.isFinite(issued.getTime())) {
    pdf.setCreationDate(issued);
    pdf.setModificationDate(issued);
  }
  const size = doc.paper === "A4" ? [595.28, 841.89] : [612, 792],
    margin = 44,
    width = size[0] - margin * 2;
  const supported = new Set(font.getCharacterSet());
  const clean = (value) =>
    String(value ?? "")
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
      .replace(/\t/g, "  ");
  function text(value) {
    const s = clean(value);
    for (const char of s)
      if (char !== "\n" && !supported.has(char.codePointAt(0)))
        throw Error(
          "The PDF font cannot display “" +
            char +
            "”. Replace that character before downloading.",
        );
    return s;
  }
  function wrap(value, size = 10, available = width) {
    const result = [];
    for (const paragraph of text(value).split("\n")) {
      let current = "";
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        if (font.widthOfTextAtSize(word, size) > available) {
          if (current) {
            result.push(current);
            current = "";
          }
          for (const char of word) {
            if (
              current &&
              font.widthOfTextAtSize(current + char, size) > available
            ) {
              result.push(current);
              current = "";
            }
            current += char;
          }
        } else if (
          current &&
          font.widthOfTextAtSize(current + " " + word, size) > available
        ) {
          result.push(current);
          current = word;
        } else current += (current ? " " : "") + word;
      }
      result.push(current);
    }
    return result;
  }
  let page, y;
  function newPage() {
    page = pdf.addPage(size);
    const top=size[1];
    page.drawRectangle({x:0,y:top-84,width:size[0],height:84,color:ink});
    page.drawRectangle({x:0,y:top-88,width:size[0],height:4,color:rgb(.70,.32,.21)});
    page.drawText('E34 Lore',{x:margin,y:top-35,size:21,font:brandFont,color:rgb(.97,.96,.92)});
    page.drawText('BMW WORKSHOP & VEHICLE RECORDS',{x:margin,y:top-55,size:8,font,color:rgb(.85,.89,.85)});
    page.drawText('e34lore.com',{x:size[0]-margin-font.widthOfTextAtSize('e34lore.com',10),y:top-36,size:10,font,color:rgb(.97,.96,.92)});
    const siteLink=pdf.context.obj({Type:'Annot',Subtype:'Link',Rect:[size[0]-margin-90,top-44,size[0]-margin,top-24],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of('https://e34lore.com')}});
    page.node.addAnnot(pdf.context.register(siteLink));
    y=top-116;
  }
  function room(height) {
    if (y - height < 90) newPage();
  }
  function paragraph(
    value,
    { size = 10, color = ink, after = 9, indent = 0 } = {},
  ) {
    const lines = wrap(value, size, width - indent);
    for (const content of lines) {
      room(size * 1.45);
      page.drawText(content, { x: margin + indent, y, size, font, color });
      y -= size * 1.45;
    }
    y -= after;
  }
  function heading(value,nextHeight=24) {
    room(32+nextHeight);
    y -= 6;
    paragraph(value, { size: 13, color: accent, after: 7 });
  }
  function field(label, value) {
    if (value?.toString().trim()) paragraph(label + ": " + value);
  }
  function referenceLink(href) {
    const url = new URL(href, "https://e34lore.com");
    if (url.protocol !== "https:")
      throw Error("A technical reference has an unsupported address.");
    for (const content of wrap(url.href, 9)) {
      room(14);
      page.drawText(content, { x: margin, y, size: 9, font, color: accent });
      const annotation = pdf.context.obj({
        Type: "Annot",
        Subtype: "Link",
        Rect: [
          margin,
          y - 3,
          margin + font.widthOfTextAtSize(content, 9),
          y + 10,
        ],
        Border: [0, 0, 0],
        A: { Type: "Action", S: "URI", URI: PDFString.of(url.href) },
      });
      page.node.addAnnot(pdf.context.register(annotation));
      y -= 14;
    }
    y -= 9;
  }
  async function photoSection(items,title,{maxHeight=180}={}) {
    if(!items.length)return;
    let first=true;
    for(const item of items) {
      const bytes=await photo(item.id);
      if(!bytes)throw Error('A selected photograph could not load. Retry before sharing this report.');
      const image=await pdf.embedJpg(bytes),scaled=image.scale(Math.min(width/image.width,maxHeight/image.height));
      const caption=item.caption||'Owner-supplied photograph';
      const captionHeight=wrap(caption,9).length*13.05+12;
      room(Math.min(scaled.height+captionHeight+22+(first?40:0),size[1]-206));
      if(first){heading(title,Math.min(scaled.height+captionHeight+20,size[1]-238));first=false;}
      page.drawRectangle({x:margin,y:y-scaled.height-8,width,height:scaled.height+16,color:rgb(.96,.96,.94),borderColor:line,borderWidth:.5});
      page.drawImage(image,{x:margin+(width-scaled.width)/2,y:y-scaled.height,width:scaled.width,height:scaled.height});
      y-=scaled.height+22;
      paragraph(caption,{size:9,color:muted,after:14});
    }
  }
  newPage();
  paragraph((purposes[doc.purpose]||'Vehicle report').toUpperCase(),{size:9,color:accent,after:8});
  paragraph(doc.title, { size: 21, after: 8 });
  paragraph(
    (purposes[doc.purpose] || "Vehicle report") +
      " · " +
      (doc.issued_on || issued.toISOString().slice(0, 10) + " UTC") +
      (doc.revision ? " · Version " + doc.revision : ""),
    { size: 9, color: muted, after: 16 },
  );
  field('Prepared for',doc.prepared_for);
  paragraph(doc.vehicle.label, { size: 14, after: 5 });
  paragraph(doc.vehicle.configuration, { color: muted, after: 5 });
  field("Odometer", doc.vehicle.mileage);
  field("VIN", doc.vehicle.vin);
  await photoSection(photographs.vehicle,'Vehicle photograph',{maxHeight:170});
  if (doc.contact) {
    heading("Owner contact");
    field("Name", doc.contact.name);
    field("Email", doc.contact.email);
    field("Phone", doc.contact.phone);
    field("Preferred contact", doc.contact.preferred);
  }
  if (doc.concern.primary || doc.concern.requested) {
    heading("Reason for this report");
    field("Concern", doc.concern.primary);
    field("Requested work or inspection", doc.concern.requested);
    field("First noticed", doc.concern.onset);
    field("Frequency", doc.concern.frequency);
    field("Conditions", doc.concern.conditions);
  }
  await photoSection(photographs.issue,'Problem photographs');
  if (doc.observations?.length) {
    heading("Owner observations");
    for (const item of doc.observations) {
      field(item.label + (item.date ? " · " + item.date : ""), item.value);
    }
  }
  function recordHeight(item){return (
        wrap([item.date, item.title].filter(Boolean).join(" · "), 11).length *
          15.95 +
        3 +
        wrap(
          [item.kind, item.mileage, item.source].filter(Boolean).join(" · "),
          9,
        ).length *
          13.05 +
        5 +
        wrap(item.body, 10, width - 10).length * 14.5 +
        9 +
        (item.costs ? wrap(item.costs, 10, width - 10).length * 14.5 + 9 : 0));}
  for(const section of reportRecordSections(doc.records||[],doc.purpose)) {
    heading(section.title,Math.min(recordHeight(section.records[0]),size[1]-246));
    for (const item of section.records) {
      const required=recordHeight(item);
      room(Math.min(required, size[1] - 246));
      paragraph([item.date, item.title].filter(Boolean).join(" · "), {
        size: 11,
        after: 3,
      });
      paragraph(
        [item.kind, item.mileage, item.source].filter(Boolean).join(" · "),
        { size: 9, color: muted, after: 5 },
      );
      paragraph(item.body, { indent: 10 });
      if (item.costs) paragraph(item.costs, { indent: 10, color: muted });
    }
  }
  if (doc.references?.length) {
    heading("Parts and technical references");
    for (const item of doc.references) {
      room(48);
      paragraph(reportReferenceLabel(item), {
        size: 11,
        after: 3,
      });
      paragraph(
        item.verification === "suggestion"
          ? "Possible match; not a confirmed identity."
          : item.verification === "owner-confirmed"
            ? "Identified by the owner; not independently verified."
            : "Technical reference; confirm applicability to the installed part.",
        { size: 9, color: muted, after: 4 },
      );
      if (item.href) referenceLink(item.href);
    }
  }
  if (doc.notes) {
    heading("Owner notes");
    paragraph(doc.notes);
  }
  await photoSection(photographs.supporting,'Supporting photographs');
  const pages = pdf.getPages();
  for (const [i, p] of pages.entries()) {
    p.drawLine({
      start: { x: margin, y: 78 },
      end: { x: size[0] - margin, y: 78 },
      thickness: 0.5,
      color: line,
    });
    p.drawText('E34 Lore  /  e34lore.com',{x:margin,y:64,size:8,font:brandFont,color:accent});
    p.drawText(`${i+1} / ${pages.length}`,{x:size[0]-margin-30,y:64,size:8,font,color:muted});
    const foot = wrap(reportDisclaimer, 8, width);
    for (const [j, s] of foot.entries())
      p.drawText(s, { x: margin, y: 48 - j * 11, size: 8, font, color: muted });
  }
  return pdf.save({ useObjectStreams: true });
}
