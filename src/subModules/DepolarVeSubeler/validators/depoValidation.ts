/**
 * Webakus ERP - Depo ve Şube Formu Doğrulama Kuralları (depoValidation.ts)
 *
 * Başlıca Sorumlulukları:
 * - Depo / şube / mağaza kartı formu için alan bazlı ve form geneli doğrulama kurallarını yönetmek.
 * - Kısa Kod ve Adı alanlarının zorunluluğunu denetlemek.
 */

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
}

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

  return errors;
};
