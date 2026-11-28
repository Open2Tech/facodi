import { readerReferences } from './lessonReader';
import type { Json } from '@/integrations/supabase/types';

// Curated public EXO documentation images, with descriptive localized labels.
// Do not interpret the documentation version as the screenshot's UI version.
const labels: Record<string, [string, string]> = {
  v17_fiscalPackage: ['Pacote fiscal', 'Fiscal package'],
  v17_togglePortugueseInvoicing: ['Ativação da faturação portuguesa', 'Enable Portuguese invoicing'],
  v17_backend: ['Seleção do backend de certificação', 'Certification backend selection'],
  v17_taxonomy01: ['Taxonomias contabilísticas', 'Accounting taxonomies'],
  v17_defaultTaxes: ['Impostos predefinidos', 'Default taxes'],
  v17_fiscalPositions: ['Posições fiscais', 'Fiscal positions'],
  v17_series: ['Séries documentais', 'Document series'],
  v17_newSerie2: ['Configuração de uma série documental', 'Document series setup'],
  v17_ATCUD_QRcode: ['ATCUD e código QR', 'ATCUD and QR code'],
  v19_proforma_order_button: ['Criação de pró-forma a partir da encomenda', 'Pro forma creation from order'],
  v19_proforma_qty_column: ['Coluna de quantidades em pró-forma', 'Pro forma quantity column'],
  v17_printInvoice: ['Impressão da fatura', 'Invoice printing'],
  v17_printCreditNote: ['Impressão da nota de crédito', 'Credit note printing'],
  v17_NE_with_downpayment: ['Encomenda com adiantamento', 'Order with advance payment'],
  v17_FT_with_section: ['Fatura com secção de adiantamento', 'Invoice with advance payment section'],
  v17_stock_locations1: ['Localizações de stock', 'Stock locations'],
  v17_stock_operations01: ['Configuração de operações de inventário', 'Inventory operation configuration'],
  v17_slips01: ['Documentação de transporte', 'Transport documents'],
  v17_posConfiguration06: ['Configuração do POS', 'POS settings'],
  v17_posConfiguration10: ['Configuração complementar do POS', 'Additional POS settings'],
  v19_saftElement_invoiceColumn: ['Estado do elemento SAF-T na fatura', 'Invoice SAF-T element status'],
  v19_saftElement_saleActions: ['Ações sobre os elementos SAF-T', 'SAF-T element actions'],
  v17_exportSAFT1: ['Exportação SAF-T', 'SAF-T export'],
  v19_edi_settings: ['Configuração da faturação eletrónica', 'E-invoicing settings'],
  v19_edi_partner_format: ['Formato eletrónico no parceiro', 'Partner electronic format'],
  v19_edi_invoice_attachment: ['Anexo eletrónico da fatura', 'Electronic invoice attachment'],
  v19_withholding_tax_config: ['Configuração de retenção na fonte', 'Withholding tax configuration'],
  v19_withholding_payment_wizard: ['Retenção no assistente de pagamento', 'Withholding in payment wizard'],
  v19_efatura_mapping_list: ['Lista de mapeamentos e-Fatura', 'e-Fatura mapping list'],
  v19_efatura_mapping_form: ['Formulário de mapeamento e-Fatura', 'e-Fatura mapping form'],
  v17_vat_dpIVA01: ['Declaração periódica de IVA', 'Periodic VAT return'],
  v17_vat_recapitulative01: ['Declaração recapitulativa', 'Recapitulative statement'],
  v17_configTransferModels01: ['Modelos de transferência de saldos', 'Balance transfer templates'],
  v17_useTransferModels01: ['Utilização de modelos de transferência', 'Using balance transfer templates'],
  v17_defaultMBprovider: ['Prestador Multibanco predefinido', 'Default Multibanco provider'],
  v19_dmr_form: ['Formulário DMR', 'DMR form'],
  v19_dri_form: ['Formulário DRI', 'DRI form'],
  v17_bdNeutralized: ['Base de dados neutralizada', 'Neutralized database'],
};
export type ExoDocumentationScreen = { url: string; alt: string; version: string };
export function readExoDocumentationScreens(metadata: Json, language: string): ExoDocumentationScreen[] {
  const localized = language === 'pt' ? 0 : 1;
  return readerReferences(metadata).flatMap(url => {
    const match = /^https:\/\/documentation\.exosoftware\.pt\/20\.0\/pt_PT\/_images\/(v(17|18|19|20)_[A-Za-z0-9_]+)\.png$/.exec(url);
    if (!match || !Object.prototype.hasOwnProperty.call(labels, match[1])) return [];
    return [{ url, alt: labels[match[1]][localized], version: match[2] }];
  }).slice(0, 4);
}
