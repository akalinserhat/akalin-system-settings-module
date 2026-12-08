/**
 * Webakus ERP - Depo ve Şube Formu Doğrulama Kuralları (depoValidation.ts)
 *
 * Başlıca Sorumlulukları:
 * - Depo / şube / mağaza kartı formu için alan bazlı ve form geneli doğrulama kurallarını yönetmek.
 * - Kısa Kod, Adı ve Mağaza Reyonları satırlarının zorunluluk ve uzunluk denetimlerini yapmak.
 */

export interface DepoReyonuFormItem {
  id?: number;
  _uid?: string;
  ad: string;
  urunGrubuIds: number[];
  konum: number | null;
  kat: number | null;
  bolge: string;
  siraNo?: number;
}

export interface DepoFormData {
  id?: number;
  ad: string;
  kod: string;
  tur: number;
  telefon?: string;
  adres: string;
  adresIlId: string | number | null;
  adresIlceId: string | number | null;
  adresBucakId: string | number | null;
  adresKoyId: string | number | null;
  adresMahalleId: string | number | null;
  adresCaddeSokakId: string | number | null;
  adresDisKapiId: string | number | null;
  adresIcKapiId: string | number | null;
  sorumluPersonelIds: number[];
  aktifMi: boolean;
  seriTakibiYapilirMi: boolean;
  hizmetBolgeleri: any[];
  reyonlar: DepoReyonuFormItem[];
}

export const isReyonRowEmpty = (row?: Partial<DepoReyonuFormItem> | null): boolean => {
  if (!row) return true;
  const hasAd = Boolean(row.ad && String(row.ad).trim());
  const hasGroups = Array.isArray(row.urunGrubuIds) && row.urunGrubuIds.length > 0;
  const hasKonum = row.konum !== null && row.konum !== undefined && String(row.konum) !== '';
  const hasKat = row.kat !== null && row.kat !== undefined && String(row.kat) !== '';
  const hasBolge = Boolean(row.bolge && String(row.bolge).trim());
  return !hasAd && !hasGroups && !hasKonum && !hasKat && !hasBolge;
};

export const validateDepoField = (
  name: string,
  value: unknown,
  _formData?: DepoFormData,
  t: any = (k: string, f?: string) => f || k
): string | null => {
  const strVal = value != null ? String(value).trim() : '';

  switch (name) {
    case 'kod':
      if (!strVal) {
        return `${t('auto_kisa_kod__2928', 'Kısa Kod')} ${t('validation_zorunludur', 'zorunludur.')}`;
      }
      break;

    case 'ad':
      if (!strVal) {
        return `${t('auto_adi__dee3', 'Adı')} ${t('validation_zorunludur', 'zorunludur.')}`;
      }
      break;

    default:
      break;
  }

  return null;
};

/**
 * Form geneli toplu doğrulama (kaydetmeden önce çağrılır).
 */
export const validateDepoForm = (
  formData: DepoFormData,
  t: any = (k: string, f?: string) => f || k
): Record<string, string> => {
  const errors: Record<string, string> = {};

  const kodErr = validateDepoField('kod', formData.kod, formData, t);
  if (kodErr) errors.kod = kodErr;

  const adErr = validateDepoField('ad', formData.ad, formData, t);
  if (adErr) errors.ad = adErr;

  if (formData.tur === 2 && Array.isArray(formData.reyonlar)) {
    const nonEmptyRows = formData.reyonlar.filter(r => !isReyonRowEmpty(r));
    for (const row of nonEmptyRows) {
      const reyonAd = (row.ad || '').trim();
      if (!reyonAd) {
        errors.reyonlar = t('reyon_ismi_zorunludur', 'Doldurulan reyon satırlarında Reyon İsmi zorunludur.');
        break;
      }
      if (reyonAd.length > 150) {
        errors.reyonlar = t('reyon_ismi_max_uzunluk', 'Reyon ismi en fazla 150 karakter olabilir.');
        break;
      }
      if (row.bolge && row.bolge.trim().length > 150) {
        errors.reyonlar = t('reyon_bolge_max_uzunluk', 'Bölge adı en fazla 150 karakter olabilir.');
        break;
      }
    }
  }

  return errors;
};
