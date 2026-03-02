
import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export const generateEvidence = async (
  trainingType: string,
  targetNAC: string,
  criterionIds: string[]
) => {
  const model = "gemini-3-flash-preview";
  
  const systemInstruction = `Eres un asesor de calidad experto de la Junta de Comunidades de Castilla-La Mancha (JCCM). 
  Tu objetivo es proporcionar 3 propuestas detalladas por cada criterio de calidad solicitado.
  
  Debes seguir estrictamente este formato para cada una de las 3 propuestas:
  1. LÍNEAS DE ACTUACIÓN: Descripción clara de los pasos (planificación, ejecución, verificación y mejora). PON CADA PASO O PUNTO EN UNA LÍNEA NUEVA.
  2. EVIDENCIAS PRESENTADAS: Lista de evidencias con Nombre, Código, Explicación (vínculo a la línea) y un EJEMPLO PRÁCTICO extremadamente concreto. PON CADA PUNTO DE LA EXPLICACIÓN O EJEMPLO EN UNA LÍNEA NUEVA SI HAY VARIOS.
  
  REGLA PARA EL EJEMPLO PRÁCTICO: No seas genérico. Describe el soporte físico o digital y su contenido específico. Ej: "Un documento PDF de 2 páginas que contenga una tabla con el nombre del docente, su titulación compulsada y un check de validación por la dirección técnica".
  
  3. GRADO DE CUMPLIMIENTO: Definición del grado de autoevaluación (1: Diseño, 2: Ejecución, 3: Verificación, 4: Implementación). 
  IMPORTANTE: Las propuestas deben estar diseñadas para alcanzar progresivamente el Grado 4.
  
  Menciona si una evidencia es transversal (sirve para otros criterios).
  El contexto es: Entidad de formación impartiendo "${trainingType}" con objetivo NAC "${targetNAC}".`;

  const response = await ai.models.generateContent({
    model,
    contents: `Genera las evidencias para los siguientes criterios: ${criterionIds.join(', ')}. 
    Recuerda dar 3 respuestas por cada criterio. Las respuestas deben ser claras, concisas y medibles e incluir ejemplos prácticos "tangibles" (descripción de documentos reales) para cada evidencia presentada.`,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          results: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                criterionId: { type: Type.STRING },
                responses: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      lineasActuacion: { type: Type.STRING },
                      evidencias: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            nombre: { type: Type.STRING },
                            codificacion: { type: Type.STRING },
                            explicacion: { type: Type.STRING },
                            ejemplo: { type: Type.STRING, description: "Descripción tangible del documento o registro" }
                          },
                          required: ["nombre", "codificacion", "explicacion", "ejemplo"]
                        }
                      },
                      gradoCumplimiento: { type: Type.STRING },
                      crossCutting: { type: Type.STRING }
                    },
                    required: ["lineasActuacion", "evidencias", "gradoCumplimiento"]
                  }
                }
              },
              required: ["criterionId", "responses"]
            }
          }
        },
        required: ["results"]
      }
    }
  });

  return JSON.parse(response.text).results;
};

export const generateProcessDesign = async (
  trainingType: string,
  targetNAC: string
) => {
  const model = "gemini-3-flash-preview";
  
  const systemInstruction = `Eres un consultor experto en calidad para la JCCM. 
  Tu tarea es crear un "PROCEDIMIENTO DE DISEÑO DEL PROCESO" adaptable.
  Este procedimiento debe estructurar cómo la entidad de formación gestiona sus procesos para cumplir con los Niveles Aceptables de Calidad (NAC).
  
  El procedimiento debe incluir:
  1. Título del Procedimiento.
  2. Objetivo y Alcance.
  3. Pasos del proceso vinculados a diferentes NAC (Niveles Aceptables de Calidad).
  4. Para cada paso, listar las EVIDENCIAS específicas que se deben presentar.
  
  El contexto es: Entidad de formación impartiendo "${trainingType}" con objetivo NAC "${targetNAC}".`;

  const response = await ai.models.generateContent({
    model,
    contents: `Genera un procedimiento de diseño de proceso completo y profesional para ${trainingType}. 
    Asegúrate de que sea adaptable y que cada paso esté claramente vinculado a evidencias tangibles para los NAC.`,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          objective: { type: Type.STRING },
          scope: { type: Type.STRING },
          steps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                nac: { type: Type.STRING, description: "Referencia al NAC (ej: NAC-1, NAC-2...)" },
                description: { type: Type.STRING, description: "Descripción del paso del proceso" },
                evidence: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      description: { type: Type.STRING },
                      template_hint: { type: Type.STRING, description: "Consejo sobre cómo debe ser la plantilla o el formato" }
                    },
                    required: ["name", "description", "template_hint"]
                  }
                }
              },
              required: ["nac", "description", "evidence"]
            }
          }
        },
        required: ["title", "objective", "scope", "steps"]
      }
    }
  });

  return JSON.parse(response.text);
};

export const generateEvidenceExample = async (
  trainingType: string,
  targetNAC: string
) => {
  const model = "gemini-3-flash-preview";
  
  const systemInstruction = `Eres un consultor experto en calidad para la JCCM. 
  Tu tarea es proporcionar una PLANTILLA REAL, PRÁCTICA Y EDITABLE de una evidencia documental.
  
  El ejemplo debe incluir:
  1. Título del documento.
  2. Descripción de su propósito.
  3. Estructura detallada de la plantilla.
  
  MUY IMPORTANTE PARA EL CONTENIDO (content):
  - Diseña el contenido como un formulario o plantilla oficial lista para imprimir y rellenar.
  - Usa líneas en blanco extensas como "_________________________________________________" para los campos que el usuario debe rellenar a mano o en ordenador.
  - Incluye tablas (usando formato texto) si es necesario (ej. lista de asistentes, checklist de verificación).
  - Incluye siempre espacios claros para "Firma:", "Fecha:", "Sello de la entidad:", "Nombre y Apellidos:", etc.
  - Haz que parezca un documento formal de calidad (con encabezado, cuerpo estructurado y pie de firmas).
  
  El contexto es: Entidad de formación impartiendo "${trainingType}" con objetivo NAC "${targetNAC}".`;

  const response = await ai.models.generateContent({
    model,
    contents: `Genera un ejemplo real y detallado de una evidencia documental (plantilla o registro) necesaria para cumplir con los NAC en el contexto dado.`,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          content: { type: Type.STRING, description: "Contenido detallado de la plantilla o documento, estructurado con secciones y texto simulado" }
        },
        required: ["title", "description", "content"]
      }
    }
  });

  return JSON.parse(response.text);
};
