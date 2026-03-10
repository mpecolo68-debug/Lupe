
import React, { useState, useRef } from 'react';
import { QUALITY_CRITERIA } from './constants';
import { CriterionOutput, ProcessDesignOutput, EvidenceExample } from './types';
import { generateEvidence, generateProcessDesign, requestEvidenceExample } from './services/geminiService';
import { generateEvidenceDocx } from './utils/docxGenerator';
import { generateEvidenceXlsx } from './utils/xlsxGenerator';
import { 
  ClipboardDocumentCheckIcon, 
  ArrowPathIcon, 
  AcademicCapIcon, 
  BeakerIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  DocumentArrowDownIcon,
  PrinterIcon,
  SparklesIcon,
  LightBulbIcon,
  DocumentTextIcon,
  DocumentIcon,
  TableCellsIcon
} from '@heroicons/react/24/outline';

const EXAMPLE_OPTIONS = [
  "Plantilla de informe final con NC, causa raíz y plan de acciones correctivas",
  "Registro de control de proceso (checklist) vinculado a NAC",
  "Acta de inspección con hallazgos y evidencias fotográficas referenciadas",
  "Registro de calibración/verificación de equipos",
  "Lista de verificación de cumplimiento documental (NAC)",
  "Parte de incidencia / no conformidad y acciones inmediatas"
];

const App: React.FC = () => {
  const [trainingType, setTrainingType] = useState('');
  const [targetNAC, setTargetNAC] = useState('');
  const [selectedCriteria, setSelectedCriteria] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [results, setResults] = useState<CriterionOutput[]>([]);
  const [processDesign, setProcessDesign] = useState<ProcessDesignOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showExample, setShowExample] = useState(false);
  const [exampleRequest, setExampleRequest] = useState(EXAMPLE_OPTIONS[0]);
  const [customExampleRequest, setCustomExampleRequest] = useState('');
  const [isGeneratingExample, setIsGeneratingExample] = useState(false);
  const [generatedExample, setGeneratedExample] = useState<EvidenceExample | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const handleRequestExample = async () => {
    const requestText = exampleRequest === 'Otro (especificar)' ? customExampleRequest : exampleRequest;
    if (!requestText.trim()) {
      setError("Por favor, especifica el ejemplo que necesitas.");
      return;
    }
    
    setIsGeneratingExample(true);
    setError(null);
    setGeneratedExample(null);
    setShowExample(true);
    
    try {
      const example = await requestEvidenceExample(requestText);
      setGeneratedExample(example);
    } catch (err) {
      console.error(err);
      setError("Error al generar el ejemplo de evidencia. Por favor, inténtalo de nuevo.");
    } finally {
      setIsGeneratingExample(false);
    }
  };

  const toggleCriterion = (id: string) => {
    setSelectedCriteria(prev => 
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  };

  const handleGenerate = async () => {
    if (!trainingType || !targetNAC || selectedCriteria.length === 0) {
      setError('Por favor, completa todos los campos y selecciona al menos un criterio.');
      return;
    }
    setError(null);
    setLoading(true);
    setProcessDesign(null);
    try {
      const data = await generateEvidence(trainingType, targetNAC, selectedCriteria);
      setResults(data);
    } catch (err) {
      console.error(err);
      setError('Error al generar las evidencias. Por favor, inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateProcessDesign = async () => {
    if (!trainingType || !targetNAC) {
      setError('Por favor, completa el tipo de formación y el objetivo NAC.');
      return;
    }
    setError(null);
    setLoading(true);
    setResults([]);
    try {
      const data = await generateProcessDesign(trainingType, targetNAC);
      setProcessDesign(data);
    } catch (err) {
      console.error(err);
      setError('Error al generar el diseño del proceso. Por favor, inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const exportToPDF = async () => {
    if (!resultsRef.current) return;
    setExporting(true);

    const element = resultsRef.current;
    const opt = {
      margin: [10, 10, 10, 10],
      filename: `Informe_Calidad_JCCM_${new Date().toISOString().split('T')[0]}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { 
        scale: 2, 
        useCORS: true, 
        letterRendering: true,
        scrollY: 0
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
    };

    try {
      // @ts-ignore
      if (window.html2pdf) {
        // @ts-ignore
        await window.html2pdf().set(opt).from(element).save();
      } else {
        throw new Error("html2pdf library not loaded");
      }
    } catch (err) {
      console.error("PDF Export Error:", err);
      alert("Error al exportar PDF.");
    } finally {
      setExporting(false);
    }
  };

  const exportToWord = () => {
    let content = '';

    if (processDesign) {
      content += `<h2>${processDesign.title}</h2>`;
      content += `<h3>Objetivo</h3><p>${processDesign.objective.replace(/\n/g, '<br/>')}</p>`;
      content += `<h3>Alcance</h3><p>${processDesign.scope.replace(/\n/g, '<br/>')}</p>`;
      processDesign.steps.forEach((step, idx) => {
        content += `<h3>Paso ${idx + 1}: ${step.nac}</h3>`;
        content += `<p>${step.description.replace(/\n/g, '<br/>')}</p>`;
        step.evidence.forEach(ev => {
          content += `<div class="evidence-box">`;
          content += `<h4>${ev.name}</h4>`;
          content += `<p>${ev.description.replace(/\n/g, '<br/>')}</p>`;
          content += `<div class="example-box"><p><strong>Ejemplo:</strong> ${ev.template_hint.replace(/\n/g, '<br/>')}</p></div>`;
          content += `</div>`;
        });
      });
    } else if (results.length > 0) {
      results.forEach((criterionResult, index) => {
        const criterion = QUALITY_CRITERIA.find(c => c.id === criterionResult.criterionId);
        if (index > 0) {
          content += `<br clear="all" style="page-break-before:always" />`;
        }
        content += `<h2>${criterionResult.criterionId} - ${criterion?.title}</h2>`;
        content += `<p><strong>Categoría:</strong> ${criterion?.category}</p>`;
        
        criterionResult.responses.forEach((resp, idx) => {
          const gradeInfo = getGradeInfo(resp.gradoCumplimiento, idx);
          content += `<h3>Opción ${idx + 1} - Grado ${gradeInfo.number} (${gradeInfo.label})</h3>`;
          content += `<h4>Línea de Actuación</h4>`;
          content += `<p>${resp.lineasActuacion.replace(/\n/g, '<br/>')}</p>`;
          
          content += `<h4>Evidencias Clave</h4>`;
          resp.evidencias.forEach(ev => {
            content += `<div class="evidence-box">`;
            content += `<p><strong>${ev.nombre}</strong> (<em>${ev.codificacion}</em>)</p>`;
            content += `<p>${ev.explicacion.replace(/\n/g, '<br/>')}</p>`;
            content += `<div class="example-box"><p><strong>Ejemplo Práctico:</strong><br/>${ev.ejemplo.replace(/\n/g, '<br/>')}</p></div>`;
            content += `</div>`;
          });
          
          if (resp.crossCutting) {
            content += `<h4>Transversalidad</h4>`;
            content += `<p>${resp.crossCutting.replace(/\n/g, '<br/>')}</p>`;
          }
          
          content += `<p><strong>Cumplimiento:</strong> ${resp.gradoCumplimiento.replace(/\n/g, '<br/>')}</p>`;
          content += `<hr/>`;
        });
      });
    }

    const header = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <meta charset='utf-8'>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.5; color: #334155; }
          h1 { color: #0f172a; font-size: 24px; }
          h2 { color: #b91c1c; border-bottom: 2px solid #b91c1c; padding-bottom: 5px; margin-top: 30px; }
          h3 { color: #1e293b; margin-top: 20px; font-size: 18px; }
          h4 { color: #dc2626; margin-top: 15px; font-size: 14px; text-transform: uppercase; }
          p { margin-bottom: 10px; }
          .evidence-box { border: 1px solid #e2e8f0; padding: 15px; margin-bottom: 20px; background-color: #f8fafc; }
          .example-box { border: 1px dashed #f59e0b; background-color: #fffbeb; padding: 10px; margin-top: 10px; color: #92400e; }
          .grade { font-weight: bold; font-size: 1.2em; color: #dc2626; }
          hr { border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0; }
        </style>
      </head>
      <body>
        <h1>INFORME TÉCNICO DE CALIDAD - JCCM</h1>
        <p><strong>Tipo de Formación:</strong> ${trainingType}</p>
        <p><strong>Contexto NAC:</strong> ${targetNAC}</p>
        <p><strong>Fecha:</strong> ${new Date().toLocaleDateString('es-ES')}</p>
        <hr/>
        ${content}
      </body>
      </html>`;

    const blob = new Blob(['\ufeff', header], {
      type: 'application/msword'
    });
    
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Informe_Calidad_JCCM_${new Date().toISOString().split('T')[0]}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getGradeInfo = (text: string, index: number) => {
    const match = text.match(/Grado\s*(\d+)/i);
    const num = match ? parseInt(match[1]) : Math.min(4, index + 2);
    const labels: Record<number, string> = { 1: 'Diseño', 2: 'Ejecución', 3: 'Verificación', 4: 'Implementación' };
    return { number: num, label: labels[num] || 'N/A' };
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 selection:bg-red-100">
      {/* Header */}
      <header className="mb-10 text-center">
        <div className="inline-flex items-center justify-center p-3 bg-red-600 rounded-2xl shadow-lg shadow-red-200 mb-6">
          <ClipboardDocumentCheckIcon className="h-10 w-10 text-white" />
        </div>
        <h1 className="text-4xl font-black text-slate-900 mb-2">Asesor de Calidad JCCM</h1>
        <p className="text-slate-500 font-medium max-w-lg mx-auto leading-relaxed">
          Preparación técnica de evidencias <span className="text-red-600 font-bold">NAC</span> para entidades de formación.
        </p>
      </header>

      {/* Input Section */}
      <section className="bg-white rounded-3xl shadow-xl border border-slate-100 p-8 mb-12 no-print">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
          <div className="space-y-2">
            <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1 flex items-center gap-2">
              <SparklesIcon className="h-4 w-4 text-red-500" /> Tipo de Formación
            </label>
            <textarea 
              rows={2}
              className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-red-500/10 focus:border-red-500 transition-all outline-none text-sm font-medium"
              value={trainingType}
              onChange={(e) => setTrainingType(e.target.value)}
              placeholder="Ej: Certificados de Profesionalidad..."
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1 flex items-center gap-2">
              <CheckCircleIcon className="h-4 w-4 text-red-500" /> Objetivo NAC
            </label>
            <textarea 
              rows={2}
              className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-red-500/10 focus:border-red-500 transition-all outline-none text-sm font-medium"
              value={targetNAC}
              onChange={(e) => setTargetNAC(e.target.value)}
              placeholder="Ej: Auditoría Anual de Calidad..."
            />
          </div>
        </div>

        <div className="mb-10">
          <h2 className="text-lg font-bold text-slate-800 mb-4">Criterios a evaluar</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
            {QUALITY_CRITERIA.map(criterion => (
              <button
                key={criterion.id}
                onClick={() => toggleCriterion(criterion.id)}
                className={`text-left p-3 rounded-xl border-2 transition-all flex items-start space-x-3 ${
                  selectedCriteria.includes(criterion.id) ? 'border-red-500 bg-red-50' : 'border-slate-100 hover:bg-slate-50'
                }`}
              >
                <span className={`font-black shrink-0 ${selectedCriteria.includes(criterion.id) ? 'text-red-600' : 'text-slate-300'}`}>{criterion.id}</span>
                <span className="text-[11px] font-semibold leading-tight">{criterion.title}</span>
              </button>
            ))}
          </div>
        </div>

        {error && <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-xl text-sm font-bold animate-shake">{error}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            onClick={handleGenerateProcessDesign}
            disabled={loading}
            className={`py-4 rounded-2xl font-black text-white shadow-xl flex items-center justify-center space-x-3 transition-all ${
              loading ? 'bg-slate-400' : 'bg-slate-800 hover:bg-slate-900 active:scale-[0.98]'
            }`}
          >
            {loading ? <ArrowPathIcon className="h-5 w-5 animate-spin" /> : <SparklesIcon className="h-5 w-5" />}
            <span className="uppercase tracking-widest text-sm">{loading ? 'Procesando...' : 'Opción 1 Diseño del Proceso'}</span>
          </button>

          <button
            onClick={handleGenerate}
            disabled={loading}
            className={`py-4 rounded-2xl font-black text-white shadow-xl flex items-center justify-center space-x-3 transition-all ${
              loading ? 'bg-slate-400' : 'bg-red-600 hover:bg-red-700 active:scale-[0.98]'
            }`}
          >
            {loading ? <ArrowPathIcon className="h-5 w-5 animate-spin" /> : <BeakerIcon className="h-5 w-5" />}
            <span className="uppercase tracking-widest text-sm">{loading ? 'Procesando...' : 'Generar Evidencias'}</span>
          </button>
        </div>
      </section>

      {/* Results Section */}
      {(results.length > 0 || processDesign) && (
        <div className="space-y-8 animate-fadeIn">
          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200 shadow-xl sticky top-4 z-50 no-print">
            <div className="flex items-center gap-3">
              <div className="bg-red-100 p-2 rounded-xl"><ClipboardDocumentCheckIcon className="h-6 w-6 text-red-600" /></div>
              <div>
                <h2 className="text-base font-black text-slate-800 leading-none">Resultados del Asesor</h2>
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">Descarga disponible en múltiples formatos</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={exportToPDF} className="bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all">
                <DocumentArrowDownIcon className="h-4 w-4" /> PDF
              </button>
              <button onClick={exportToWord} className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all">
                <DocumentIcon className="h-4 w-4" /> WORD
              </button>
            </div>
          </div>

          {/* Result Content */}
          <div ref={resultsRef} className="bg-white rounded-[2rem] p-10 border border-slate-100 shadow-sm">
            {processDesign ? (
              <div className="space-y-12">
                <div className="text-center border-b border-slate-100 pb-10">
                  <h2 className="text-3xl font-black text-slate-900 uppercase mb-4">{processDesign.title}</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-left">
                    <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
                      <h4 className="text-xs font-black text-red-600 uppercase mb-2 tracking-widest">Objetivo</h4>
                      <p className="text-sm text-slate-600 leading-relaxed">{processDesign.objective}</p>
                    </div>
                    <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
                      <h4 className="text-xs font-black text-red-600 uppercase mb-2 tracking-widest">Alcance</h4>
                      <p className="text-sm text-slate-600 leading-relaxed">{processDesign.scope}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-10">
                  {processDesign.steps.map((step, idx) => (
                    <div key={idx} className="relative pl-12 page-break-inside-avoid">
                      <div className="absolute left-0 top-0 w-8 h-8 bg-red-600 text-white rounded-full flex items-center justify-center font-black text-sm shadow-lg shadow-red-200">
                        {idx + 1}
                      </div>
                      <div className="mb-4">
                        <div className="flex items-center gap-3 mb-1">
                          <h3 className="text-lg font-black text-slate-800 uppercase">{step.nac}</h3>
                          <span className="h-px flex-grow bg-slate-100"></span>
                        </div>
                        <p className="text-sm text-slate-500 font-medium">{step.description}</p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {step.evidence.map((ev, evIdx) => (
                          <div key={evIdx} className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm hover:border-red-200 transition-colors">
                            <h4 className="text-xs font-black text-slate-900 mb-2 flex items-center gap-2">
                              <DocumentTextIcon className="h-3.5 w-3.5 text-red-600" />
                              {ev.name}
                            </h4>
                            <p className="text-[11px] text-slate-500 mb-4 leading-relaxed">{ev.description}</p>
                            <div className="bg-red-50 p-3 rounded-xl border border-red-100">
                              <p className="text-[10px] text-red-800 font-bold italic">💡 {ev.template_hint}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-16">
                {results.map((criterionResult) => {
                const criterion = QUALITY_CRITERIA.find(c => c.id === criterionResult.criterionId);
                return (
                  <div key={criterionResult.criterionId} className="page-break-before">
                    <div className="mb-8 border-l-4 border-red-600 pl-4">
                      <h2 className="text-xl font-black text-slate-900 uppercase">{criterionResult.criterionId} - {criterion?.title}</h2>
                      <span className="text-[10px] font-black text-red-600 uppercase tracking-widest">{criterion?.category}</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {criterionResult.responses.map((resp, idx) => {
                        const gradeInfo = getGradeInfo(resp.gradoCumplimiento, idx);
                        return (
                          <div key={idx} className="border border-slate-200 rounded-3xl p-6 bg-slate-50/50 flex flex-col page-break-inside-avoid">
                            <div className="flex justify-between items-center mb-6">
                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Opción {idx + 1}</span>
                              <div className="flex items-center gap-1">
                                <span className="text-lg font-black text-red-600">{gradeInfo.number}</span>
                                <span className="text-[8px] font-bold text-slate-500 uppercase">{gradeInfo.label}</span>
                              </div>
                            </div>

                            <div className="space-y-4 flex-grow">
                              <div>
                                <h4 className="text-[9px] font-black text-red-600 uppercase mb-2">Línea de Actuación</h4>
                                <p className="text-xs text-slate-700 leading-relaxed italic">{resp.lineasActuacion}</p>
                              </div>

                              <div className="space-y-3">
                                <h4 className="text-[9px] font-black text-red-600 uppercase">Evidencias Clave</h4>
                                {resp.evidencias.map((ev, evIdx) => (
                                  <div key={evIdx} className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm">
                                    <div className="flex justify-between items-start mb-1">
                                      <span className="text-[11px] font-black text-slate-900 leading-tight">{ev.nombre}</span>
                                      <span className="text-[8px] font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">{ev.codificacion}</span>
                                    </div>
                                    <p className="text-[10px] text-slate-500 mb-3">{ev.explicacion}</p>
                                    
                                    {/* Ejemplo Visual */}
                                    <div className="bg-amber-50 border border-amber-100 rounded-xl p-3">
                                      <div className="flex items-center gap-1.5 mb-1 text-amber-600">
                                        <LightBulbIcon className="h-3 w-3" />
                                        <span className="text-[8px] font-black uppercase tracking-widest">Ejemplo Práctico</span>
                                      </div>
                                      <p className="text-[11px] text-amber-900 font-bold leading-tight">{ev.ejemplo}</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="mt-6 pt-4 border-t border-slate-200">
                              <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                                <div className="bg-red-600 h-full" style={{ width: `${(gradeInfo.number / 4) * 100}%` }}></div>
                              </div>
                              <p className="text-[9px] text-center mt-2 font-bold text-slate-400 uppercase tracking-tighter">{resp.gradoCumplimiento}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    )}

      {/* Solicitar Ejemplo Evidencia Section */}
      {(results.length > 0 || processDesign) && (
        <div className="mt-12 w-full max-w-4xl mx-auto bg-white rounded-3xl shadow-xl border border-slate-200 p-8 md:p-12 animate-fadeIn no-print">
          <div className="mb-8">
            <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight flex items-center gap-3">
              <DocumentTextIcon className="h-8 w-8 text-amber-500" />
              Solicitar ejemplo de evidencia
            </h2>
            <p className="text-sm text-slate-500 mt-2 font-medium">Selecciona un tipo de evidencia o describe uno personalizado para generar una plantilla de ejemplo.</p>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-widest mb-2">Tipo de evidencia</label>
              <select
                value={exampleRequest}
                onChange={(e) => setExampleRequest(e.target.value)}
                className="w-full bg-slate-50 border-2 border-slate-200 rounded-xl px-4 py-3 text-sm font-medium text-slate-700 focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 transition-all"
              >
                {EXAMPLE_OPTIONS.map((opt, idx) => (
                  <option key={idx} value={opt}>{opt}</option>
                ))}
                <option value="Otro (especificar)">Otro (especificar)</option>
              </select>
            </div>

            {exampleRequest === 'Otro (especificar)' && (
              <div className="animate-fadeIn">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-widest mb-2">Especificar evidencia</label>
                <input
                  type="text"
                  value={customExampleRequest}
                  onChange={(e) => setCustomExampleRequest(e.target.value)}
                  placeholder="Ej: Plantilla para control de asistencia diaria"
                  className="w-full bg-slate-50 border-2 border-slate-200 rounded-xl px-4 py-3 text-sm font-medium text-slate-700 focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 transition-all"
                />
              </div>
            )}

            <div className="flex justify-end pt-4">
              <button
                onClick={handleRequestExample}
                disabled={isGeneratingExample}
                className={`bg-amber-500 hover:bg-amber-600 text-white px-8 py-4 rounded-2xl font-black shadow-xl flex items-center gap-3 transition-all active:scale-[0.98] ${isGeneratingExample ? 'opacity-70 cursor-not-allowed' : ''}`}
              >
                {isGeneratingExample ? (
                  <ArrowPathIcon className="h-6 w-6 animate-spin" />
                ) : (
                  <LightBulbIcon className="h-6 w-6" />
                )}
                <span className="uppercase tracking-widest text-sm">
                  {isGeneratingExample ? 'Generando...' : 'Pedir Ejemplo de Evidencia'}
                </span>
              </button>
            </div>
          </div>

          {/* Preview Panel */}
          {showExample && generatedExample && (
            <div className="mt-12 pt-12 border-t border-slate-200 animate-fadeIn relative">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-400 to-orange-500 rounded-full"></div>
              
              <div className="text-center mb-10">
                <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">{generatedExample.title}</h3>
                <p className="text-sm font-bold text-slate-500 uppercase tracking-widest mt-2">
                  Formato: {generatedExample.type === 'word' ? 'Documento (Word)' : 'Tabla (Excel)'}
                </p>
              </div>

              {/* Word Preview */}
              {generatedExample.type === 'word' && generatedExample.wordContent && (
                <div className="space-y-6 text-sm text-slate-700 max-w-3xl mx-auto">
                  {generatedExample.wordContent.sections.map((section, idx) => (
                    <div key={idx} className="bg-slate-50 rounded-2xl p-6 border border-slate-100">
                      <h4 className="text-lg font-black text-slate-800 mb-4 border-b border-slate-200 pb-2">
                        {idx + 1}. {section.heading}
                      </h4>
                      <ul className="space-y-3 font-medium">
                        {section.items.map((item, itemIdx) => {
                          const parts = item.split(':');
                          if (parts.length > 1) {
                            return (
                              <li key={itemIdx} className="flex items-start">
                                <span className="font-bold text-slate-900 min-w-[30%] pr-4">{parts[0]}:</span>
                                <span className="text-slate-500 italic">{parts.slice(1).join(':').trim()}</span>
                              </li>
                            );
                          }
                          return (
                            <li key={itemIdx} className="flex items-start">
                              <span className="text-slate-700">{item}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              {/* Excel Preview */}
              {generatedExample.type === 'excel' && generatedExample.excelContent && (
                <div className="w-full overflow-x-auto bg-slate-50 rounded-2xl border border-slate-200">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr>
                        {generatedExample.excelContent.headers.map((header, idx) => (
                          <th key={idx} className="bg-slate-200 text-slate-800 font-bold text-xs uppercase tracking-wider p-4 border-b border-slate-300 whitespace-nowrap">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {generatedExample.excelContent.rows.map((row, rowIdx) => (
                        <tr key={rowIdx} className="border-b border-slate-200 last:border-0 hover:bg-white transition-colors">
                          {row.map((cell, cellIdx) => (
                            <td key={cellIdx} className={`p-4 text-sm ${cell === '[Completar]' || cell === '' ? 'text-slate-400 italic' : 'text-slate-700 font-medium'}`}>
                              {cell || '[Completar]'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Download Buttons */}
              <div className="flex justify-center gap-4 pt-10 mt-10 border-t border-slate-200">
                <button
                  onClick={() => generateEvidenceDocx(generatedExample)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-2xl font-black shadow-xl flex items-center gap-3 transition-all active:scale-[0.98]"
                >
                  <DocumentIcon className="h-6 w-6" />
                  <span className="uppercase tracking-widest text-sm">Descargar (Word)</span>
                </button>
                
                {generatedExample.type === 'excel' && (
                  <button
                    onClick={() => generateEvidenceXlsx(generatedExample)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-4 rounded-2xl font-black shadow-xl flex items-center gap-3 transition-all active:scale-[0.98]"
                  >
                    <TableCellsIcon className="h-6 w-6" />
                    <span className="uppercase tracking-widest text-sm">Descargar (Excel)</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      <footer className="mt-20 py-10 border-t border-slate-200 text-center text-slate-400 no-print">
        <p className="text-[10px] mt-3 uppercase tracking-[0.4em] font-medium">Asesoría de Calidad Técnica - FP para el Empleo</p>
      </footer>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 5px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fadeIn { animation: fadeIn 0.5s ease-out; }
        @keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
        .animate-shake { animation: shake 0.3s ease-in-out; }
        @media print { .no-print { display: none !important; } }
        .page-break-before { page-break-before: always; }
        .page-break-inside-avoid { page-break-inside: avoid; }
      `}</style>
    </div>
  );
};

export default App;
