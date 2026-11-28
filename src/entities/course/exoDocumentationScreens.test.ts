import { describe, expect, it } from 'vitest';
import { readExoDocumentationScreens } from './exoDocumentationScreens';

const root = 'https://documentation.exosoftware.pt/20.0/pt_PT/_images/';
describe('EXO documentation screenshots', () => {
  it('localizes labels, deduplicates and preserves the original screenshot version', () => {
    const url = root + 'v19_edi_settings.png';
    const metadata = { references: [url, url, root + 'v17_backend.png'] };
    expect(readExoDocumentationScreens(metadata, 'pt')).toEqual([
      { url, alt: 'Configuração da faturação eletrónica', version: '19' },
      { url: root + 'v17_backend.png', alt: 'Seleção do backend de certificação', version: '17' },
    ]);
    expect(readExoDocumentationScreens(metadata, 'en')[0].alt).toBe('E-invoicing settings');
  });
  it('rejects non-curated images, credential screens, external domains and other paths', () => {
    expect(readExoDocumentationScreens({ references: [
      root + 'v17_ATcredentials.png',
      root + 'v19_at_certificates_configured.png',
      root + 'v19_edi_settings.png?tracking=1',
      'https://example.org/20.0/pt_PT/_images/v19_edi_settings.png',
      'https://documentation.exosoftware.pt/19.0/pt_PT/_images/v19_edi_settings.png',
      root + 'v19_efatura_mapping_list.png',
    ] }, 'en')).toHaveLength(1);
    expect(readExoDocumentationScreens(null, 'pt')).toEqual([]);
  });
  it('limits the gallery to four images', () => {
    expect(readExoDocumentationScreens({ references: ['v17_fiscalPackage', 'v17_backend', 'v17_defaultTaxes', 'v17_fiscalPositions', 'v17_series'].map(name => root + name + '.png') }, 'pt')).toHaveLength(4);
  });
});
