export interface IndustryOption {
  readonly id: string;
  readonly label: string;
  readonly iconUrl: string;
}

export const industryOptions: readonly IndustryOption[] = [
  { id: 'general', label: 'Allgemeines Unternehmen', iconUrl: '/industry-icons/general.svg' },
  { id: 'beverages', label: 'Getränke & Brauerei', iconUrl: '/industry-icons/beverages.svg' },
  { id: 'finance', label: 'Finanzen & Versicherung', iconUrl: '/industry-icons/finance.svg' },
  { id: 'technology', label: 'Technologie', iconUrl: '/industry-icons/technology.svg' },
  { id: 'retail', label: 'Handel & Verkauf', iconUrl: '/industry-icons/retail.svg' },
  { id: 'gastronomy', label: 'Gastronomie', iconUrl: '/industry-icons/gastronomy.svg' },
  { id: 'construction', label: 'Bau & Immobilien', iconUrl: '/industry-icons/construction.svg' },
  { id: 'health', label: 'Gesundheit', iconUrl: '/industry-icons/health.svg' },
  { id: 'logistics', label: 'Transport & Logistik', iconUrl: '/industry-icons/logistics.svg' },
  { id: 'media', label: 'Medien & Unterhaltung', iconUrl: '/industry-icons/media.svg' },
] as const;

export function getIndustry(id?: string): IndustryOption {
  return industryOptions.find((item) => item.id === id) ?? industryOptions[0]!;
}
