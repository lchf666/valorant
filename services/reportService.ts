import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

/**
 * Generates a PDF briefing by capturing a DOM element.
 * This resolves font encoding issues (Chinese characters) by rasterizing the report first.
 */
export const generateBriefingPDF = async (
  element: HTMLElement,
  fileName: string
) => {
  try {
    // 1. Capture the hidden HTML template as a high-res canvas
    const canvas = await html2canvas(element, {
      scale: 2, // 2x scale for crisp text
      useCORS: true, 
      logging: false,
      backgroundColor: '#ffffff' // Ensure white background
    });

    // 2. Convert to JPEG to save space (PNG can be large)
    const imgData = canvas.toDataURL('image/jpeg', 0.95);

    // 3. Create PDF
    // A4 size: 210mm x 297mm
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();

    // 4. Add image to PDF, filling the page
    pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);

    // 5. Save
    pdf.save(`VAL_LAB_${fileName}.pdf`);
  } catch (error) {
    console.error("PDF Generation Failed:", error);
    alert("导出报告失败，请检查浏览器兼容性。");
  }
};