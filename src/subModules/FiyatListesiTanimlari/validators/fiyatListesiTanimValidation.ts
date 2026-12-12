/**
 * @file fiyatListesiTanimValidation.ts
 * @description Fiyat listesi tanımı formu ve kullanıcı tanımlı liste türü oluşturma için saf doğrulama kuralları.
 */

import { TFunction } from 'i18next';
import { FiyatListesiTuruDto } from '../dtos/FiyatListesiTanimlariDto';

export interface FiyatListesiTanimFormData {
    kod: string;
    ad: string;
    aciklama?: string;
    fiyatTuru: number;
    fiyatListesiTuruId: number | null;
    dovizCinsi: string;
    kdvDahilMi: boolean;
    aktifMi: boolean;
}

export const validateFiyatListesiTuru = (
    rawAd: string,
    existingTurler: FiyatListesiTuruDto[],
    t: TFunction
): Record<string, string> => {
    const errors: Record<string, string> = {};
    const ad = (rawAd || '').trim();

    if (!ad) {
        errors.ad = t('FiyatListesi_errTurAdiZorunlu', 'Liste türü adı zorunludur.');
        return errors;
    }

    if (ad.length > 100) {
        errors.ad = t('FiyatListesi_errTurAdiUzun', 'Liste türü adı en fazla 100 karakter olabilir.');
        return errors;
    }

    const normalized = ad.toLocaleLowerCase('tr-TR');
    const exists = existingTurler.some(
        (item) => item.ad.trim().toLocaleLowerCase('tr-TR') === normalized
    );
    if (exists) {
        errors.ad = t('FiyatListesi_errTurMevcut', '"{{ad}}" isimli liste türü zaten mevcut.', { ad });
    }

    return errors;
};

export const validateFiyatListesiTanimField = (
    field: keyof FiyatListesiTanimFormData,
    value: any,
    t: TFunction
): string => {
    if (field === 'kod') {
        if (!value || !String(value).trim()) {
            return t('FiyatListesi_errKodZorunlu', 'Liste Kodu zorunludur.');
        }
    }
    if (field === 'ad') {
        if (!value || !String(value).trim()) {
            return t('FiyatListesi_errAdZorunlu', 'Liste Adı zorunludur.');
        }
    }
    if (field === 'fiyatListesiTuruId') {
        if (!value || Number(value) <= 0) {
            return t('FiyatListesi_errTurZorunlu', 'Liste Türü seçilmesi zorunludur.');
        }
    }
    return '';
};

export const validateFiyatListesiTanimForm = (
    data: FiyatListesiTanimFormData,
    t: TFunction
): Record<string, string> => {
    const errors: Record<string, string> = {};
    const kodError = validateFiyatListesiTanimField('kod', data.kod, t);
    if (kodError) errors.kod = kodError;

    const adError = validateFiyatListesiTanimField('ad', data.ad, t);
    if (adError) errors.ad = adError;

    const turError = validateFiyatListesiTanimField('fiyatListesiTuruId', data.fiyatListesiTuruId, t);
    if (turError) errors.fiyatListesiTuruId = turError;

    return errors;
};
