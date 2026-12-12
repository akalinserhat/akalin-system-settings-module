/**
 * @file fiyatListesiTanimDefaultValue.ts
 * @description Fiyat listesi tanımı formu için başlangıç varsayılan değerleri.
 */

export interface FiyatListesiTanimDefaultValues {
    kod: string;
    ad: string;
    aciklama: string;
    fiyatTuru: number;
    fiyatListesiTuruId: number | null;
    dovizCinsi: string;
    kdvDahilMi: boolean;
    aktifMi: boolean;
}

export const getFiyatListesiTanimDefaultValues = (): FiyatListesiTanimDefaultValues => ({
    kod: '',
    ad: '',
    aciklama: '',
    fiyatTuru: 1, // Toptan
    fiyatListesiTuruId: null,
    dovizCinsi: 'TRY',
    kdvDahilMi: false,
    aktifMi: true
});
