import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import { EvidenceExample } from '../types';

export const generateEvidenceDocx = async (example: EvidenceExample) => {
  if (!example.wordContent) return;

  const children: any[] = [
    new Paragraph({
      text: example.title,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 400 },
    }),
  ];

  example.wordContent.sections.forEach((section, index) => {
    children.push(
      new Paragraph({ 
        text: `${index + 1}. ${section.heading}`, 
        heading: HeadingLevel.HEADING_2, 
        spacing: { before: 400, after: 100 } 
      })
    );

    section.items.forEach(item => {
      const parts = item.split(':');
      if (parts.length > 1) {
        children.push(
          new Paragraph({ 
            children: [
              new TextRun({ text: `• ${parts[0]}: `, bold: true }), 
              new TextRun(parts.slice(1).join(':').trim())
            ],
            spacing: { before: 50, after: 50 }
          })
        );
      } else {
        children.push(
          new Paragraph({ 
            children: [new TextRun({ text: `• ${item}` })],
            spacing: { before: 50, after: 50 }
          })
        );
      }
    });
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906, // A4 width in twips (21 cm)
              height: 16838, // A4 height in twips (29.7 cm)
            },
            margin: {
              top: 1440, // 2.54 cm in twips
              right: 1440,
              bottom: 1440,
              left: 1440,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  
  // Create slug from title
  const slug = example.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  link.download = `Ejemplo_Evidencia_${slug}.docx`;
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
