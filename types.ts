
export enum Grade {
  DESIGN = 1,
  EXECUTION = 2,
  VERIFICATION = 3,
  IMPLEMENTATION = 4
}

export interface Criterion {
  id: string;
  title: string;
  category: string;
}

export interface EvidenceResponse {
  lineasActuacion: string;
  evidencias: {
    nombre: string;
    codificacion: string;
    explicacion: string;
    ejemplo: string;
  }[];
  gradoCumplimiento: string;
  crossCutting?: string; // If this evidence serves other procedures
}

export interface CriterionOutput {
  criterionId: string;
  responses: EvidenceResponse[];
}

export interface ProcessDesignStep {
  nac: string;
  description: string;
  evidence: {
    name: string;
    description: string;
    template_hint: string;
  }[];
}

export interface ProcessDesignOutput {
  title: string;
  objective: string;
  scope: string;
  steps: ProcessDesignStep[];
}

export interface EvidenceExample {
  title: string;
  type: 'word' | 'excel';
  wordContent?: {
    sections: {
      heading: string;
      items: string[];
    }[];
  };
  excelContent?: {
    headers: string[];
    rows: string[][];
  };
}
