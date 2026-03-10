import * as XLSX from 'xlsx';
import { EvidenceExample } from '../types';

export const generateEvidenceXlsx = (example: EvidenceExample) => {
  if (!example.excelContent) return;

  // Create worksheet data
  const wsData: any[][] = [];
  
  // Add Title
  wsData.push([example.title]);
  wsData.push([]); // Empty row
  
  // Add Headers
  wsData.push(example.excelContent.headers);
  
  // Add Rows
  example.excelContent.rows.forEach(row => {
    wsData.push(row);
  });

  // Create workbook and worksheet
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // Style the title (basic styling, xlsx community edition has limited styling, but we can merge cells)
  if (!ws['!merges']) ws['!merges'] = [];
  ws['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: example.excelContent.headers.length - 1 } });

  // Set column widths
  const colWidths = example.excelContent.headers.map(header => ({
    wch: Math.max(header.length + 5, 20) // Minimum width 20, or header length + 5
  }));
  ws['!cols'] = colWidths;

  // Add worksheet to workbook
  XLSX.utils.book_append_sheet(wb, ws, "Ejemplo Evidencia");

  // Create slug from title
  const slug = example.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  const fileName = `Ejemplo_Evidencia_${slug}.xlsx`;

  // Generate and download
  XLSX.writeFile(wb, fileName);
};
