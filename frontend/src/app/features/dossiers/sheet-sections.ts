import { ANGLE_CLASSES, Specialty } from '../../domain/dossiers/dossier.model';

export interface SheetField {
  /** Property of the sheet; its label is `sheet.<key>`. */
  key: string;
  type: 'line' | 'text' | 'number' | 'switch' | 'choice';
  min?: number;
  max?: number;
  suffix?: string;
  options?: string[];
  placeholderKey?: string;
}

export interface SheetSection {
  titleKey: string;
  fields: SheetField[];
}

const text = (key: string): SheetField => ({ key, type: 'text' });
const line = (key: string): SheetField => ({ key, type: 'line' });
const number = (key: string, min: number, max: number, suffix = ''): SheetField => ({
  key,
  type: 'number',
  min,
  max,
  suffix,
});

const DIAGNOSIS: SheetSection = {
  titleKey: 'sheet.sectionDiagnosis',
  fields: [text('diagnosis'), text('plan')],
};

/** What each specialty's fiche asks, section by section. */
export const SHEET_SECTIONS: Record<Specialty, SheetSection[]> = {
  general: [
    {
      titleKey: 'sheet.sectionAnamnesis',
      fields: [text('medicalHistory'), text('dentalHistory')],
    },
    { titleKey: 'sheet.sectionExam', fields: [text('exam')] },
    DIAGNOSIS,
  ],
  perio: [
    {
      titleKey: 'sheet.sectionAnamnesis',
      fields: [
        text('medicalHistory'),
        { key: 'smoker', type: 'switch' },
        number('brushingPerDay', 0, 5),
      ],
    },
    {
      titleKey: 'sheet.sectionPerioIndices',
      fields: [
        number('plaqueIndex', 0, 100, ' %'),
        number('bleedingIndex', 0, 100, ' %'),
        { ...text('pockets'), placeholderKey: 'sheet.pocketsHint' },
        line('mobility'),
        line('recession'),
      ],
    },
    DIAGNOSIS,
  ],
  ortho: [
    { titleKey: 'sheet.sectionAnamnesis', fields: [text('medicalHistory'), text('habits')] },
    {
      titleKey: 'sheet.sectionOcclusion',
      fields: [
        { key: 'angleClass', type: 'choice', options: ANGLE_CLASSES },
        number('overjet', -10, 20, ' mm'),
        number('overbite', -10, 20, ' mm'),
        line('crowding'),
        line('midline'),
      ],
    },
    {
      titleKey: 'sheet.sectionTreatment',
      fields: [line('appliance'), number('durationMonths', 1, 60)],
    },
    DIAGNOSIS,
  ],
};
